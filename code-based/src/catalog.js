// Fictional starting catalog. Frozen so no code path can change the reference data.
export const CATALOG = Object.freeze([
  Object.freeze({ code: 'CAM-01', name: 'Camera kit', stock: 4, maintenance: false }),
  Object.freeze({ code: 'TRI-02', name: 'Tripod', stock: 2, maintenance: false }),
  Object.freeze({ code: 'MIC-03', name: 'Wireless microphone', stock: 1, maintenance: false }),
  Object.freeze({ code: 'PRJ-04', name: 'Mini projector', stock: 1, maintenance: true }),
])
export const MAX_PER_REQUEST = 5
