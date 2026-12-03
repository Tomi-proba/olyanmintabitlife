import type { EventDefinition } from '../../engine/eventEngine'
import { egeszsegEvents } from './egeszseg'
import { ingatlanEvents } from './ingatlan'
import { kapcsolatokEvents } from './kapcsolatok'
import { munkaEvents } from './munka'
import { penzEvents } from './penz'
import { vallalkozasEvents } from './vallalkozas'
import { veletlenEvents } from './veletlen'

export const ALL_EVENTS: EventDefinition[] = [
  ...egeszsegEvents,
  ...munkaEvents,
  ...vallalkozasEvents,
  ...ingatlanEvents,
  ...penzEvents,
  ...kapcsolatokEvents,
  ...veletlenEvents,
]
