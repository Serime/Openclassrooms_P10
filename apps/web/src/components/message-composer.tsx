'use client';

import { MESSAGE_MAX_LENGTH } from '@ycyw/contracts';
import { type KeyboardEvent, useState } from 'react';
import { Button, Form, Label, Text, TextArea, TextField } from 'react-aria-components';

export function MessageComposer({ onSend }: { onSend: (body: string) => void }) {
  const [body, setBody] = useState('');

  function submit() {
    const trimmed = body.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setBody('');
  }

  function handleKeyDown(event: KeyboardEvent) {
    // isComposing : la touche Entrée valide alors un caractère accentué ou asiatique, pas le message.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  }

  return (
    <Form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <TextField value={body} onChange={setBody} maxLength={MESSAGE_MAX_LENGTH}>
        <Label>Votre message</Label>
        <TextArea rows={3} onKeyDown={handleKeyDown} />
        <Text slot="description">Entrée pour envoyer, Maj + Entrée pour aller à la ligne.</Text>
      </TextField>
      <Button type="submit">Envoyer</Button>
    </Form>
  );
}
