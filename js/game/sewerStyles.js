/** 하수구 생물마다의 고유 움직임. (g, e, dt, R, S, base) 로 부르고, base() 는 원래 움직임(헤엄, 통로 걷기) */
import { raccoon, croc, snapper, catfish, snakehead, dog } from './sewerHunt.js';
import { roach, ratking, loach, larvae, bullfrog, pigeon } from './sewerPrey.js';

export const SEWER_STYLES = { raccoon, croc, snapper, catfish, snakehead, dog, roach, ratking, loach, larvae, bullfrog, pigeon };
