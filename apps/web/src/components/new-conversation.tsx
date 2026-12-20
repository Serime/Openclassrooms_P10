'use client';

import { type Topic, TOPICS } from '@ycyw/contracts';
import { useState } from 'react';
import { Button, Form, Label, Radio, RadioGroup } from 'react-aria-components';
import { TOPIC_LABELS } from '../lib/labels';

export function NewConversation({ onOpen }: { onOpen: (topic: Topic) => void }) {
  const [topic, setTopic] = useState<Topic>('BOOKING');
  return (
    <section aria-labelledby="new-title">
      <h2 id="new-title">Nouvelle conversation</h2>
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          onOpen(topic);
        }}
      >
        {/* Flèches pour choisir, Tabulation pour sortir du groupe : géré par React Aria. */}
        <RadioGroup value={topic} onChange={(value) => setTopic(value as Topic)}>
          <Label>Motif</Label>
          {TOPICS.map((value) => (
            <Radio key={value} value={value}>
              {TOPIC_LABELS[value]}
            </Radio>
          ))}
        </RadioGroup>
        <Button type="submit">Démarrer</Button>
      </Form>
    </section>
  );
}
