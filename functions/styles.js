// What a customer can ask for when trying a haircut on their photo: one choice for the top,
// one for the sides and back (the fade), and one for the beard. The customer's phone sends
// only these ids, never its own wording, so the picture service can only ever be asked for a
// haircut and beard from these lists.
// The ids must match src/lib/tryon.ts (scripts/test-tryon.mjs checks that they do).
export const TOPS = {
  'textured-crop': 'a short textured crop on top',
  'side-part': 'a neat combed side part on top',
  quiff: 'a voluminous quiff styled up and back on top',
  'slick-back': 'longer hair on top slicked straight back',
  'french-crop': 'a French crop on top, with a short blunt fringe cut straight across the forehead',
  crew: 'a classic short crew cut, slightly longer on top',
  fringe: 'a longer messy textured fringe falling forward over the forehead',
  curly: 'tight natural curls on top',
  buzz: 'a very short even buzz cut on top, clipper grade 2',
};
export const SIDES = {
  'low-taper': 'a low taper: the sides kept fuller, fading short only around the ears and at the neckline',
  'low-fade': 'a low fade on the sides and back, starting just above the ears',
  'mid-fade': 'a mid fade on the sides and back, starting at the temples',
  'high-fade': 'a high fade on the sides and back, starting high near the top of the head',
  'skin-fade': 'a high skin fade on the sides and back, blended all the way down to bare skin',
  undercut: 'a disconnected undercut: the sides and back clipped short to one length, with a sharp line where they meet the longer top',
  'no-fade': 'the sides and back cut short and tidy to one even length, with no fade',
};
// 'keep' leaves the beard alone, and is what is used unless the customer chooses otherwise.
export const BEARDS = {
  keep: '',
  'line-up': 'keep the beard at the length it is now, but give it sharp, clean lines on the cheeks and the neck',
  'short-boxed': 'trim the beard to a short, neat boxed beard with sharp cheek and neck lines',
  stubble: 'trim the beard right down to short, even stubble',
  goatee: 'shape the beard into a neat goatee with a moustache, and shave the cheeks clean',
};

export const validChoice = (c) => Boolean(c) && Object.hasOwn(TOPS, String(c.top)) && Object.hasOwn(SIDES, String(c.sides)) && Object.hasOwn(BEARDS, String(c.beard ?? 'keep'));

export function promptFor({ top, sides, beard = 'keep' }) {
  const withBeard = beard !== 'keep';
  return `Edit this photo of a real person. Change only the hair on the head${withBeard ? ' and the beard' : ''}. ` +
    `Hair: give them ${TOPS[top]}, with ${SIDES[sides]}. ` +
    (withBeard ? `Beard: ${BEARDS[beard]}. Do not add facial hair where there is none now. ` : 'Keep the beard and all facial hair exactly as they are now. ') +
    'Keep everything else exactly the same: the same person and identity, face shape, facial features, skin tone, ' +
    'expression, ears, clothing, anything they are wearing, background, lighting, framing and camera angle. Add nothing new to the picture. ' +
    'Keep exactly the hair color in the photo, including any grey that is already there: do not add grey or white hairs and do not lighten the hair. ' +
    'Keep both ears exactly the same size, shape, angle and position: a shorter haircut may uncover more of an ear, but the ears must not become bigger or stick out more. ' +
    'Keep the eyebrows exactly the same, and draw no stray hairs or lines across the face, lips, moustache or beard. Keep the picture as sharp and detailed as the photo. ' +
    'Do not turn, tilt or move the head, and do not change where the eyes are looking: the head must stay in exactly ' +
    'the same pose and the same place in the frame, still facing the camera, even when the haircut is a fade. Do not crop, zoom or re-frame the picture. ' +
    'The result must look like a real, unretouched photograph taken straight after a barber finished the cut.';
}

// The second picture a customer can ask for: the look they were just shown, seen from the side
// and from behind. The picture service has never seen the back of this person's head, so this
// is its impression, and the page says so.
export const TURN_PROMPT =
  'This is a photo of a real person with a fresh haircut. Make one new picture, split into two equal panels side by side, ' +
  'showing the SAME person with exactly the SAME haircut, hair color, beard, skin tone and clothing, in the same room and lighting. ' +
  'Left panel: the person seen from their left side, in full profile, head and shoulders, so the side of the haircut and the fade around the ear are clear. ' +
  'Right panel: the person seen from directly behind, head and shoulders, so the back of the haircut and the neckline are clear. ' +
  'The haircut must match the photo: the same length on top, the same fade height and the same finish. ' +
  'Add no text, labels, borders or extra people. It must look like two real, unretouched photographs taken straight after a barber finished the cut.';
