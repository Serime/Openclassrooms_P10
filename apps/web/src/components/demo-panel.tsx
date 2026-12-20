import { Button } from 'react-aria-components';
import type { ChatConnection } from '../lib/use-chat-socket';

/** Outils de démonstration. N'existeraient pas dans l'application finale. */
export function DemoPanel({ socket, connected, instance }: ChatConnection) {
  return (
    <section className="demo" aria-labelledby="demo-title">
      <h2 id="demo-title">Outils de démonstration</h2>
      <p>Relié à l’API : {connected ? instance : 'aucune copie'}</p>
      <Button className="secondary" onPress={() => (connected ? socket.disconnect() : socket.connect())}>
        {connected ? 'Couper la connexion' : 'Rétablir la connexion'}
      </Button>
    </section>
  );
}
