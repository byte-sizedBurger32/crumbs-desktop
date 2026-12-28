// Keep the order varied so neighboring days have different subjects and rhythms.
const THOUGHTS=[
  'I gave my blank page a head start. It spent the whole time being blank.',
  'A moth found the porch light. Five stars for brightness, one for conversation.',
  'There should be a tiny ribbon for remembering why you walked into a room.',
  'The comma has asked for a short pause to consider its next career move.',
  'A cloud passed for a rabbit today. Its ears became weather before I could ask.',
  'The spare buttons in my drawer are forming a small but well-dressed committee.',
  'I cleaned one corner of my desk. The other corners are watching closely.',
  'Somewhere, a spoon is having an exceptionally good day in a bowl of soup.',
  'The fern has opened a new leaf. The launch was quiet but well attended by the other leaves.',
  'Why did the bookmark take a day off? The book had reached a good stopping point.',
  'Two shadows met at noon. Neither had much to say for itself.',
  'The first pancake came out shaped like a sock. I ate it before anyone could ask for the other one.',
  'There is a particular kind of quiet just after snow lands on a bench.',
  'My pencil has an eraser at one end. I appreciate a tool that comes with a second opinion.',
  'A snail could see the whole garden from its doorstep, but it went out anyway.',
  'If you put a cup on a coaster, the table gets a hat with a very small brim.',
  'I like the sound of a drawer closing on exactly what you were looking for.',
  'My ruler would like you to know it has always drawn the line at straight lines.',
  'The wind moved my place in the book. It has a very different theory about what happens next.',
  'A warm towel is one of the few things happy to see you with wet hands.',
  'The pebble in my pocket has taken up travel. So far, it recommends the pocket.',
  'I drew a circle around what mattered. It came out as a potato, but the point stands.',
  'The last raspberry rolled to the edge of the plate for a better view.',
  'A bicycle bell says a remarkable amount for a sound with no vowels.',
  'The rain tried all the roofs on the street before settling into a rhythm.',
  'My sock drawer has no dress code. This explains several things.',
  'A closed book is a quiet room full of people waiting for you to come back.',
  'The kitchen timer cannot stir, chop, or taste. It still insists it helped with dinner.',
  'There is a bench near the path that is very good at having no agenda.',
  'My paper airplane managed one dramatic turn. It has retired from flying to pursue sculpture.',
  'The ice cube left a little lake behind. It seems to have taken the scenic route out.',
  'If an oak kept a diary, I wonder how many pages would just say “grew a bit.”',
  'A label fell off the storage box. Its new name is “Let’s find out.”',
  'The first bird to sing this morning left quite a lot of room for the second.',
  'I asked the blanket if it had plans. It unfolded a whole afternoon.',
  'A paper bag makes a surprisingly grand entrance for something full of apples.',
  'The doorstop has held the same position for years. It remains open to discussion.',
  'A drop of water rolled down the window and picked up two passengers on the way.',
  'I found a leaf in my notebook. For once, the margin had something growing in it.',
  'The colander has been considered for a promotion to bowl. There are a few holes in the plan.',
  'Some clocks tick, some glow, and the one in the oven still thinks it is last Tuesday.',
  'A rough stone and a smooth stone can sit next to each other all afternoon without comparing notes.'
];

/** Pick by local calendar day. UTC arithmetic keeps daylight saving days the same length here. */
export function thoughtFor(now) {
  const date=new Date(now);
  const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const index=(day%THOUGHTS.length+THOUGHTS.length)%THOUGHTS.length;
  return THOUGHTS[index];
}
