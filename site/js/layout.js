// One machine in the buffer the worker fills and the GPU reads:
// x y z lamp | up.x up.z yaw rotor 0..1 | r g b rotor angle | vx vy vz number
export const STRIDE = 16;
