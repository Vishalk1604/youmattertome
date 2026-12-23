// A phone held upright is asked to turn. Until it lies sideways the opening, the world and the sound wait; only the loading goes on.
const q = matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 600px)'); let up = q.matches;
const show = () => document.body.classList.toggle('turn', up);
export const upright = () => up;
/** f(is it upright now?) every time the phone is turned */
export const onTurn = (f) => q.addEventListener('change', () => f(up));
q.addEventListener('change', () => { up = q.matches; show(); }); show();
