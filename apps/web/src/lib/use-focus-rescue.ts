'use client';

import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Quand l'élément qui a le focus disparaît (bouton, champ, ligne de liste), le navigateur renvoie le focus
 * au début de la page, sans rien dire. Ici, il va sur « target », que le lecteur d'écran annonce.
 */
export function useFocusRescue(container: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>) {
  const last = useRef<Element | null>(null);

  useEffect(() => {
    const box = container.current;
    const remember = (event: FocusEvent) => {
      last.current = event.target as Element;
    };
    box?.addEventListener('focusin', remember);
    return () => box?.removeEventListener('focusin', remember);
  }, [container]);

  // Sans liste de dépendances : vérifié après chaque mise à jour de l'écran.
  useLayoutEffect(() => {
    if (!last.current || last.current.isConnected) return;
    last.current = null;
    if (document.activeElement === document.body) target.current?.focus();
  });
}
