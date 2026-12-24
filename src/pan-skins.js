// The one place that describes how PAN looks. To add a skin, add an entry to SKINS.
import {seasonFor,isNewYearsDay} from './season.js';
export const GRID={width:64,height:66}; // source pixels; the artwork is exported at 16x
export const PIXEL_SCALE=2;             // screen pixels per source pixel at 100% display scaling
export const BLINK_MS=150;
export const BLINK_EVERY_MS=[5000,11000];
export const CELEBRATE_MS=3000;
const poses={
  idle:{image:'pan-idle.png',blink:'pan-idle-blink.png'},
  nudge:{image:'pan-nudges.png'},
  brief:{image:'pan-hello.png'},
  celebrate:{image:'pan-done.png'},
  sleeping:{image:'pan-resting.png'}
};
export const SKINS={
  pan:{name:'PAN',folder:'assets/pan/',poses},
  santa:{name:'Santa PAN',folder:'assets/pan-santa/',poses},
  newyear:{name:'New Year PAN',folder:'assets/pan-newyear/',poses},
  newyearsday:{name:'New Year’s Day PAN',folder:'assets/pan-newyearsday/',poses}
};
export const DEFAULT_SKIN='pan';
export const skinFor=(now=Date.now())=>isNewYearsDay(now)?'newyearsday':{christmas:'santa',newyear:'newyear'}[seasonFor(now)] ?? DEFAULT_SKIN;
export const skinFiles=()=>Object.values(SKINS).flatMap(skin=>Object.values(skin.poses).flatMap(pose=>[pose.image,pose.blink].filter(Boolean).map(file=>skin.folder+file)));
