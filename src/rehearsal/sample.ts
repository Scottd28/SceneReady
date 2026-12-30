import bus from '../../fixtures/last-bus.json' with { type: 'json' };
import type { Scene } from './plan';

export const production = {
  id: 'last-bus-demo',
  title: bus.title,
  actor: 'JO',
  scenes: [
    ...bus.scenes,
    {
      id: 's2',
      title: 'Scene 2 — The depot',
      lines: [
        { id: 'l6', speaker: 'JO', text: 'Wait!' },
        { id: 'l7', speaker: 'JO', text: 'I left my bag on that bus.' },
        { id: 'l8', speaker: 'SAM', text: 'Can we catch the driver?' },
        { id: 'l9', speaker: 'LEE', text: 'Jo, what color was the bag?' },
        { id: 'l10', speaker: 'JO', text: 'Blue, with a little silver bell on the strap. You can hear it from halfway down the street.' },
        { id: 'l11', speaker: 'LEE', text: 'I think I hear it now.' },
      ],
    },
  ] satisfies Scene[],
};
