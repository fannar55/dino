// "Ferðin til baka" alone (?chapter=ferdin): the ride back from the festival's lift to its end, for the book's tile. The festival from
// the lift (hatid.js `lifted`: everything set as the ride takes over, then the very same ride, then the end card).
import { lifted } from './hatid.js';
import { beforeCinemaSeek } from './ferdin-cinema.js';

export const chapter = { ...lifted, beforeSeek: beforeCinemaSeek };
