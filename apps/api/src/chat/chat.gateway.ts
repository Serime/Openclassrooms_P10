import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { type Ack, type JoinResult, joinSchema, type MessageDto, sendMessageSchema, SOCKET_PATH } from '@ycyw/contracts';
import { AppError, parseInput, toApiError } from '../app-error.js';
import { config } from '../config.js';
import { type CurrentUser, IdentityService } from '../identity/identity.service.js';
import { ADVISORS_ROOM, ChatNotifier, type ChatServer, type ChatSocket, conversationRoom } from './chat.notifier.js';
import { ChatService } from './chat.service.js';
import { registerSending } from './conversation.rules.js';

const SESSION_CHECK_MS = 60_000;

/** Connexion temps réel du tchat. */
@WebSocketGateway({
  path: SOCKET_PATH,
  // WebSocket seul : une connexion reste sur la même copie de l'API, sans réglage particulier du répartiteur.
  transports: ['websocket'],
  maxHttpBufferSize: 16 * 1024,
  serveClient: false,
})
export class ChatGateway implements OnGatewayInit<ChatServer>, OnGatewayConnection<ChatSocket> {
  constructor(
    private readonly identity: IdentityService,
    private readonly chat: ChatService,
    private readonly notifier: ChatNotifier,
  ) {}

  afterInit(server: ChatServer) {
    this.notifier.attach(server);
    // Avant d'accepter une connexion : la session est-elle valide ?
    server.use(async (socket, next) => {
      try {
        const user = await this.identity.findUser(socket.handshake.headers);
        if (!user) return next(new Error('UNAUTHENTICATED'));
        socket.data = { user, sentAt: [] };
        next();
      } catch (error) {
        // Base en panne, par exemple : la session n'est pas en cause, le navigateur réessaiera.
        next(new Error(toApiError(error).code));
      }
    });
  }

  async handleConnection(socket: ChatSocket) {
    socket.emit('server:hello', { instance: config.INSTANCE_NAME });
    if (socket.data.user.role === 'ADVISOR') await socket.join(ADVISORS_ROOM);

    // Une session peut être fermée ou expirer alors que la connexion est ouverte, sans que rien ne soit envoyé.
    const timer = setInterval(async () => {
      try {
        if (!(await this.identity.findUser(socket.handshake.headers))) socket.disconnect(true);
      } catch (error) {
        // Panne passagère : la connexion est gardée, nouvelle vérification dans une minute.
        console.error('Session non vérifiée :', error);
      }
    }, SESSION_CHECK_MS);
    socket.on('disconnect', () => clearInterval(timer));
  }

  /** Ouvre une conversation, ou la reprend après une coupure. */
  @SubscribeMessage('conversation:join')
  join(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown): Promise<Ack<JoinResult>> {
    return this.answer(socket, async (user) => {
      const { conversationId, afterSequence } = parseInput(joinSchema, payload);
      const conversation = await this.chat.getConversation(user, conversationId);
      // S'abonner avant de lire : un message envoyé entre les deux arrive par l'un ou l'autre chemin.
      await socket.join(conversationRoom(conversationId));
      return { conversation, messages: await this.chat.readMessages(user, conversationId, afterSequence) };
    });
  }

  @SubscribeMessage('message:send')
  send(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown): Promise<Ack<MessageDto>> {
    return this.answer(socket, async (user) => {
      const input = parseInput(sendMessageSchema, payload);
      const sentAt = registerSending(socket.data.sentAt, Date.now());
      if (!sentAt) throw new AppError('TOO_FAST', 'Trop de messages envoyés. Patientez quelques secondes.');
      socket.data.sentAt = sentAt;
      return this.chat.sendMessage(user, input);
    });
  }

  /** Vérifie la session à chaque événement, puis renvoie un résultat ou une erreur lisible. */
  private async answer<T>(socket: ChatSocket, action: (user: CurrentUser) => Promise<T>): Promise<Ack<T>> {
    try {
      const user = await this.identity.findUser(socket.handshake.headers);
      if (!user) throw new AppError('UNAUTHENTICATED', 'Votre session est terminée. Reconnectez-vous.');
      return { ok: true, data: await action(user) };
    } catch (error) {
      return { ok: false, error: toApiError(error) };
    }
  }
}
