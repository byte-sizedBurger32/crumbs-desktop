// The holiday look, by the local calendar. It turns itself on and off; nothing is stored.
// December 1–30 is Christmas (Santa PAN), December 31–January 9 is New Year (New Year PAN).
export function seasonFor(now=Date.now()) {
  const date=new Date(now),month=date.getMonth(),day=date.getDate();
  if(month===11)return day<=30?'christmas':'newyear';
  return month===0&&day<=9?'newyear':null;
}
/** January 1 gets its own look on top of the New Year season. */
export function isNewYearsDay(now=Date.now()){const date=new Date(now);return date.getMonth()===0&&date.getDate()===1;}

/** The background celebration runs January 1–9, after New Year's Eve. */
export function isNewYearCelebration(now=Date.now()){return new Date(now).getMonth()===0&&seasonFor(now)==='newyear';}
