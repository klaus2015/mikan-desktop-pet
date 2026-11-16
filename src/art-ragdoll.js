/* Shiratama 白玉 - the ragdoll.

A separate art module from Mikan's, on purpose. Mikan is built from parameters;
Shiratama is TRACED off the two reference images in shots1/ (tools/rag_*.py), so the
two cats have nothing in common internally. Keeping them in one file meant every
ragdoll edit risked moving a Mikan pixel; here a ragdoll change cannot touch Mikan.

The traced silhouette is the single source of truth for the shape: it is filled, used
as the clip for every interior detail, and stroked on top. The fur notches, the ears
and the paws therefore always match the reference, and the interior can animate
inside it without ever pushing the outline around.

Select it with  ?style=ragdoll  (or ?breed=ragdoll).
*/
(function () {
  /* ---- silhouette, traced from the line art (tools/rag_final.py) -------------
   * 196 points in art coordinates: cat height 70 units, top at y = 9.07, the body
   * axis at x = 45. The two front-paw caps are cut out so they can lift. */
  const BODY_PTS = [
    27.52, 9.41, 26.31, 11.02, 25.43, 14.58, 25.30, 19.96, 25.84, 23.59, 24.96, 24.07, 24.42, 24.80,
    24.49, 25.61, 25.30, 26.22, 23.62, 28.30, 22.20, 28.77, 22.07, 29.31, 22.34, 29.92, 20.99, 30.92,
    20.79, 32.07, 21.87, 32.81, 20.86, 34.08, 20.73, 34.89, 20.93, 35.29, 20.05, 36.57, 20.05, 37.38,
    20.39, 37.92, 19.92, 40.07, 20.12, 40.61, 20.86, 41.14, 20.73, 42.22, 21.46, 42.83, 21.60, 44.31,
    22.00, 44.78, 22.68, 44.91, 23.35, 46.05, 24.96, 47.20, 25.37, 47.94, 24.76, 49.55, 24.83, 50.09,
    25.23, 50.42, 24.63, 52.11, 24.63, 53.18, 25.03, 53.85, 23.48, 55.40, 23.55, 55.87, 24.29, 56.34,
    23.89, 58.02, 22.41, 59.97, 22.41, 60.65, 22.94, 61.18, 22.27, 62.33, 22.14, 63.67, 20.99, 65.02,
    20.39, 66.56, 20.39, 67.37, 21.06, 68.04, 20.79, 68.78, 20.79, 69.59, 21.06, 70.06, 20.59, 70.26,
    20.32, 70.73, 20.52, 71.00, 21.26, 71.20, 21.13, 72.35, 21.67, 73.02, 21.53, 74.16, 22.68, 75.30,
    22.47, 75.78, 22.61, 76.38, 23.55, 76.99, 25.70, 77.52, 27.05, 77.32, 28.73, 77.79, 29.67, 77.79,
    32.16, 77.39, 33.23, 78.26, 34.11, 78.60, 37.67, 79.00, 40.97, 78.73, 42.11, 78.20, 43.12, 77.19,
    43.79, 77.46, 46.21, 77.46, 46.82, 77.12, 47.42, 77.52, 48.16, 77.52, 49.03, 78.33, 50.18, 78.80,
    53.81, 79.00, 56.97, 78.53, 58.52, 77.52, 61.21, 77.79, 62.62, 77.32, 63.42, 77.32, 63.69, 77.05,
    65.17, 77.25, 66.99, 76.65, 67.39, 76.18, 67.19, 75.17, 68.00, 74.63, 68.06, 73.89, 68.80, 73.15,
    68.80, 71.34, 70.96, 70.33, 70.42, 70.06, 70.69, 69.59, 70.42, 68.04, 71.09, 67.37, 71.09, 66.56,
    70.49, 65.02, 69.34, 63.67, 69.21, 62.33, 68.54, 61.18, 69.07, 60.65, 69.07, 59.97, 67.59, 58.02,
    67.19, 56.34, 67.93, 55.87, 68.00, 55.40, 66.45, 53.85, 66.85, 53.18, 66.85, 52.11, 66.25, 50.42,
    66.65, 50.09, 66.72, 49.55, 66.11, 48.07, 66.38, 47.33, 68.06, 46.12, 68.80, 44.91, 69.34, 44.84,
    69.41, 43.90, 70.01, 43.30, 70.22, 41.48, 69.41, 39.26, 70.15, 38.93, 70.42, 38.52, 70.42, 37.98,
    70.08, 37.45, 70.49, 36.91, 70.49, 36.24, 69.81, 34.56, 68.40, 33.01, 69.41, 32.13, 69.27, 31.53,
    68.13, 30.79, 68.67, 29.98, 68.54, 29.38, 66.25, 29.04, 66.18, 28.23, 65.85, 27.83, 65.91, 27.02,
    64.70, 26.02, 65.31, 25.34, 65.37, 24.80, 64.84, 24.13, 64.10, 23.73, 64.70, 20.03, 64.63, 15.86,
    64.10, 12.70, 63.22, 10.41, 62.48, 9.54, 61.54, 9.14, 60.26, 9.20, 58.45, 9.81, 55.36, 11.69,
    50.72, 15.93, 49.24, 15.53, 46.41, 15.26, 42.92, 15.26, 39.96, 15.73, 39.02, 15.53, 36.33, 12.57,
    33.50, 10.55, 31.69, 9.68, 29.74, 9.14, 28.46, 9.07,
  ];

  /* ---- markings, traced off the colour reference (tools/rag_marks.py) -------
   * The tan points are a butterfly across the forehead and around both eyes, not a
   * band: sampling showed the forehead is cream at y 22 but tan at y 20. Ellipses
   * could not reproduce that, so these are the traced polygons. */
  const TAN_POLY = [
    [
      63.02, 34.35, 62.48, 33.34, 61.68, 32.74, 62.15, 32.27, 60.26, 31.33, 60.40, 31.06,
      60.87, 30.86, 60.87, 30.66, 60.20, 30.32, 59.86, 30.32, 59.39, 29.92, 58.72, 29.78,
      58.85, 29.51, 59.59, 29.24, 59.46, 28.97, 58.25, 28.30, 56.57, 28.10, 56.50, 27.90,
      56.83, 27.49, 56.70, 27.16, 55.56, 27.23, 55.36, 27.09, 55.49, 26.15, 54.88, 25.95,
      55.02, 25.54, 54.88, 25.14, 54.08, 25.14, 53.74, 25.28, 53.34, 25.75, 53.07, 25.75,
      52.93, 25.34, 52.46, 25.21, 52.33, 24.40, 51.12, 24.00, 51.05, 23.06, 50.65, 23.12,
      50.45, 22.99, 50.31, 22.18, 49.77, 22.25, 49.57, 22.12, 49.51, 21.58, 49.17, 20.97,
      48.56, 20.97, 48.03, 20.23, 47.49, 20.50, 47.35, 20.43, 47.15, 19.83, 46.95, 19.69,
      46.61, 19.96, 46.48, 19.90, 46.28, 19.22, 46.01, 18.95, 45.54, 19.29, 45.13, 18.89,
      44.60, 19.56, 44.26, 19.36, 44.06, 18.95, 43.79, 19.16, 43.59, 19.90, 43.39, 19.96,
      42.92, 19.49, 42.65, 19.49, 41.97, 20.64, 41.77, 20.70, 41.37, 20.43, 40.90, 21.04,
      40.43, 21.04, 40.23, 21.85, 39.69, 21.71, 39.42, 22.25, 38.88, 22.38, 38.48, 23.19,
      38.34, 24.07, 37.74, 24.27, 37.60, 25.21, 37.40, 25.28, 36.93, 24.74, 36.66, 24.74,
      36.66, 25.68, 36.46, 25.81, 35.92, 25.54, 35.65, 25.61, 34.85, 25.14, 34.04, 25.07,
      33.84, 25.21, 33.84, 25.41, 34.51, 26.15, 33.77, 26.49, 33.70, 27.09, 33.90, 27.29,
      33.84, 27.56, 32.43, 27.36, 32.29, 27.43, 32.43, 28.03, 32.22, 28.17, 31.48, 28.10,
      30.00, 28.44, 30.07, 28.70, 30.74, 29.44, 29.06, 29.92, 28.93, 30.25, 29.47, 31.06,
      27.65, 31.73, 27.92, 32.27, 27.25, 32.54, 26.64, 33.14, 26.64, 33.48, 26.98, 33.61,
      27.05, 33.82, 26.71, 34.22, 26.51, 34.89, 26.71, 35.03, 27.25, 34.89, 27.45, 35.16,
      26.37, 36.37, 26.37, 36.84, 26.84, 37.18, 26.37, 37.85, 26.37, 38.19, 27.25, 38.39,
      26.84, 38.93, 26.98, 39.13, 29.00, 38.93, 29.40, 39.06, 29.40, 39.26, 29.06, 39.46,
      27.58, 39.60, 27.85, 40.07, 28.93, 40.27, 29.00, 40.88, 29.67, 41.21, 29.60, 41.41,
      28.79, 41.75, 28.93, 42.02, 31.69, 41.35, 34.17, 41.01, 34.31, 40.81, 33.90, 40.41,
      34.58, 39.73, 34.64, 39.33, 36.46, 39.33, 36.46, 39.19, 35.99, 39.06, 35.79, 38.72,
      34.11, 38.25, 33.23, 37.78, 32.02, 36.64, 31.28, 35.03, 31.22, 33.14, 30.41, 32.61,
      30.27, 32.34, 31.48, 31.87, 33.17, 30.18, 35.12, 29.44, 36.39, 29.44, 37.67, 29.78,
      39.15, 30.66, 39.82, 31.46, 40.09, 31.46, 40.02, 30.18, 40.29, 29.92, 40.43, 28.84,
      40.83, 28.30, 41.30, 26.42, 41.57, 26.22, 42.18, 26.28, 41.91, 25.81, 41.71, 23.86,
      41.91, 23.73, 42.11, 23.86, 42.38, 25.28, 42.51, 25.34, 42.98, 24.47, 43.32, 24.54,
      43.52, 24.40, 43.72, 23.73, 44.66, 22.45, 45.07, 22.79, 45.47, 24.20, 45.87, 24.40,
      45.94, 24.94, 46.14, 25.14, 46.55, 25.07, 46.95, 23.26, 47.15, 23.12, 47.42, 23.26,
      46.95, 26.22, 47.29, 26.28, 47.69, 26.69, 47.69, 28.50, 48.09, 28.77, 48.09, 29.98,
      48.56, 30.92, 48.63, 31.73, 48.90, 31.73, 49.84, 30.59, 51.05, 29.85, 52.20, 29.51,
      53.47, 29.44, 54.62, 29.65, 55.76, 30.12, 57.04, 31.06, 57.44, 31.53, 58.85, 31.80,
      58.58, 32.20, 59.12, 32.40, 59.19, 32.61, 57.91, 33.08, 57.91, 34.76, 57.37, 36.17,
      56.77, 36.98, 55.83, 37.78, 54.95, 38.25, 53.27, 38.66, 52.87, 38.59, 52.80, 38.93,
      53.00, 39.06, 52.87, 39.40, 53.94, 39.26, 54.15, 39.40, 54.55, 40.27, 54.28, 40.67,
      57.04, 41.28, 59.26, 42.02, 60.73, 41.55, 61.14, 41.01, 61.21, 40.47, 62.75, 40.20,
      62.89, 39.73, 62.48, 39.53, 59.39, 39.26, 55.15, 39.46, 54.95, 39.19, 56.83, 38.86,
      61.07, 38.86, 62.75, 39.13, 63.22, 39.06, 63.09, 38.19, 63.36, 37.92, 63.16, 37.24,
      63.42, 37.04, 63.42, 36.84, 63.16, 36.44, 62.28, 35.97, 62.48, 35.70, 62.95, 35.70,
      62.62, 34.82, 63.02, 34.62,
    ],
    [
      60.47, 22.79, 60.60, 22.99, 60.40, 23.26, 60.47, 24.00, 60.94, 24.67, 60.67, 25.14,
      62.21, 26.89, 62.82, 28.03, 64.90, 29.24, 65.31, 29.31, 64.63, 28.23, 64.63, 28.03,
      64.97, 27.70, 64.57, 27.49, 64.03, 26.96, 63.96, 26.69, 62.89, 26.28, 62.35, 25.88,
      62.62, 25.41, 64.03, 25.07, 64.30, 24.80, 62.89, 24.27, 61.27, 24.07, 61.27, 23.53,
      61.14, 23.46, 61.27, 22.59, 61.00, 22.52,
    ],
    [
      27.05, 59.03, 27.11, 61.39, 27.58, 62.80, 28.32, 63.60, 29.00, 63.94, 29.13, 64.21,
      29.74, 64.55, 31.01, 66.23, 31.89, 68.92, 32.09, 69.05, 32.43, 68.92, 31.69, 66.83,
      31.42, 65.35, 31.01, 65.29, 30.07, 64.01, 29.80, 63.34, 29.67, 62.06, 29.40, 62.06,
      29.33, 62.46, 29.53, 63.87, 29.33, 64.01, 29.06, 63.94, 28.05, 62.60, 27.79, 61.99,
      27.52, 60.78, 27.58, 59.03,
    ],
    [
      63.02, 61.32, 62.62, 61.65, 62.28, 61.59, 61.88, 62.46, 61.07, 62.39, 60.13, 65.96,
      58.25, 70.53, 58.25, 70.87, 58.52, 71.00, 58.78, 70.93, 60.20, 67.57, 61.14, 64.75,
      61.41, 63.47, 62.55, 62.60, 63.16, 61.52,
    ],
  ];
  const EAR_DARK_L = [
    [
      40.90, 16.13, 40.49, 16.06, 40.43, 15.73, 40.29, 15.66, 39.96, 15.79, 39.62, 15.59,
      39.02, 15.59, 38.07, 14.52, 38.07, 14.38, 37.60, 14.11, 37.27, 13.78, 37.27, 13.51,
      36.80, 13.24, 36.26, 12.57, 35.72, 12.30, 35.65, 12.10, 35.18, 11.89, 35.05, 11.63,
      34.04, 10.95, 33.77, 10.89, 33.37, 11.09, 32.76, 10.75, 32.69, 10.55, 32.83, 10.48,
      32.83, 10.28, 32.36, 10.08, 32.02, 10.28, 30.74, 9.88, 30.07, 9.88, 29.67, 9.68,
      28.79, 9.68, 28.05, 9.94, 27.45, 10.35, 27.45, 10.68, 26.84, 11.89, 26.37, 13.64,
      26.10, 15.59, 26.10, 19.63, 26.44, 22.32, 26.84, 23.93, 27.25, 24.00, 29.00, 23.73,
      29.00, 23.53, 28.32, 23.39, 28.05, 22.85, 27.58, 21.24, 27.18, 18.75, 27.18, 16.06,
      27.45, 13.84, 27.79, 12.70, 28.39, 11.76, 29.06, 11.69, 29.47, 11.83, 29.60, 11.76,
      29.67, 11.49, 29.94, 11.49, 30.00, 11.69, 29.74, 11.83, 29.74, 11.96, 30.00, 12.10,
      30.41, 11.96, 30.54, 12.03, 30.61, 12.23, 30.48, 12.43, 32.16, 14.05, 32.36, 14.11,
      32.56, 13.98, 32.76, 14.11, 32.56, 14.52, 32.76, 14.58, 33.03, 14.45, 33.50, 14.79,
      33.50, 15.12, 33.90, 15.46, 33.90, 15.66, 33.64, 15.86, 33.64, 16.00, 34.17, 16.94,
      34.64, 16.94, 34.71, 17.14, 34.58, 17.34, 34.98, 17.48, 34.78, 17.74, 34.85, 18.15,
      35.45, 19.22, 35.59, 19.76, 35.85, 19.96, 36.19, 19.76, 37.27, 19.63, 37.60, 19.43,
      38.21, 18.75, 38.61, 17.54, 38.75, 17.48, 38.95, 17.61, 39.08, 18.15, 39.42, 18.15,
      39.62, 16.74, 39.89, 16.53, 40.76, 16.33,
    ],
    [
      25.97, 23.66, 25.10, 24.07, 24.49, 24.80, 24.56, 25.54, 24.83, 25.75, 25.43, 25.88,
      25.50, 26.08, 23.68, 28.37, 22.74, 28.57, 22.20, 28.91, 22.20, 29.51, 22.54, 29.78,
      22.54, 29.92, 21.67, 30.39, 20.99, 31.06, 20.86, 31.46, 20.93, 32.13, 21.40, 32.40,
      21.80, 32.40, 22.00, 32.67, 20.93, 34.15, 20.79, 34.82, 21.06, 35.23, 20.73, 35.56,
      20.12, 36.64, 20.12, 37.31, 20.52, 37.72, 20.52, 37.92, 20.12, 39.06, 19.99, 40.00,
      20.25, 40.67, 20.93, 41.08, 20.79, 41.55, 20.86, 42.29, 21.26, 42.56, 21.46, 42.49,
      21.67, 42.62, 21.60, 43.16, 21.80, 44.44, 22.20, 44.78, 22.74, 44.78, 23.21, 45.78,
      23.68, 46.26, 24.22, 46.46, 24.63, 46.93, 25.10, 47.13, 25.16, 47.60, 25.43, 47.87,
      25.43, 48.07, 25.10, 48.54, 24.83, 49.62, 24.89, 50.02, 25.37, 50.29, 25.43, 50.49,
      24.96, 51.30, 24.69, 52.24, 24.76, 53.32, 25.16, 53.65, 25.16, 53.79, 24.49, 54.59,
      23.75, 55.13, 23.55, 55.47, 23.62, 55.80, 24.36, 56.21, 24.42, 56.41, 24.02, 57.22,
      23.89, 58.16, 22.94, 59.17, 22.41, 60.24, 22.47, 60.58, 23.08, 60.78, 23.15, 60.98,
      22.41, 62.19, 22.20, 63.74, 21.13, 64.95, 20.59, 66.09, 20.46, 66.63, 20.52, 67.44,
      20.73, 67.71, 21.20, 67.84, 21.26, 68.04, 20.86, 68.85, 20.86, 69.52, 21.20, 69.99,
      21.20, 70.19, 20.59, 70.40, 20.46, 70.80, 20.66, 70.93, 21.26, 70.87, 21.46, 71.00,
      21.20, 72.35, 21.26, 72.55, 21.73, 72.95, 21.60, 74.09, 22.07, 74.83, 22.81, 75.24,
      22.54, 75.78, 22.54, 76.11, 23.15, 76.72, 23.89, 76.99, 24.56, 76.99, 25.57, 77.39,
      27.05, 77.25, 27.52, 77.46, 28.93, 77.73, 30.54, 77.59, 31.42, 77.32, 32.16, 77.32,
      33.30, 78.20, 33.43, 77.99, 33.23, 77.52, 32.76, 76.99, 32.63, 76.51, 32.69, 75.51,
      32.96, 74.83, 32.83, 74.63, 32.56, 74.90, 32.36, 76.11, 32.22, 76.31, 31.62, 76.45,
      31.01, 76.92, 30.07, 77.19, 28.93, 77.25, 27.32, 76.92, 26.51, 76.45, 25.77, 76.85,
      25.50, 76.85, 24.42, 76.38, 24.22, 76.18, 23.95, 76.31, 23.28, 76.18, 23.08, 75.98,
      23.08, 75.78, 23.41, 75.44, 23.35, 74.77, 22.27, 74.36, 22.07, 74.09, 22.07, 73.42,
      22.61, 72.48, 22.68, 72.08, 22.47, 72.01, 22.00, 72.35, 21.73, 72.21, 21.73, 71.74,
      22.27, 70.46, 21.94, 70.19, 22.27, 68.98, 22.14, 68.92, 21.53, 69.32, 21.33, 69.19,
      21.53, 68.18, 21.94, 67.30, 22.00, 66.70, 21.73, 66.70, 21.20, 67.17, 20.99, 67.03,
      20.99, 66.50, 21.40, 65.55, 22.07, 64.61, 22.88, 63.87, 22.81, 63.00, 22.94, 62.33,
      24.15, 60.38, 24.02, 60.17, 23.28, 60.24, 23.08, 60.11, 23.08, 59.91, 24.49, 58.16,
      24.76, 56.81, 25.43, 55.94, 25.50, 55.60, 24.83, 55.60, 24.63, 55.33, 25.84, 54.06,
      26.64, 52.78, 26.64, 52.51, 26.51, 52.44, 25.63, 53.11, 25.30, 53.11, 25.23, 52.58,
      25.50, 51.63, 25.97, 50.63, 27.32, 49.08, 27.18, 48.88, 25.57, 49.68, 25.37, 49.55,
      25.70, 48.47, 26.44, 47.60, 26.31, 47.40, 26.04, 47.47, 25.84, 47.33, 26.17, 46.79,
      26.17, 46.59, 25.43, 46.59, 25.03, 46.26, 24.96, 46.05, 24.56, 45.85, 24.29, 45.99,
      24.15, 45.92, 23.95, 45.45, 23.48, 45.25, 23.15, 44.51, 23.08, 43.90, 22.94, 43.83,
      22.54, 44.10, 22.27, 43.90, 22.34, 42.83, 22.74, 41.48, 22.61, 41.41, 21.67, 41.95,
      21.40, 41.82, 21.53, 41.01, 22.14, 40.14, 22.27, 39.46, 22.00, 39.46, 20.86, 40.34,
      20.59, 40.14, 20.59, 39.60, 20.93, 38.59, 22.14, 37.04, 22.14, 36.91, 21.87, 36.84,
      20.93, 37.24, 20.73, 37.11, 20.73, 36.84, 20.99, 36.30, 22.00, 34.96, 21.87, 34.76,
      21.40, 34.76, 21.33, 34.49, 22.14, 33.48, 24.02, 31.93, 23.89, 31.73, 22.41, 31.66,
      21.73, 31.93, 21.46, 31.73, 21.46, 31.60, 21.67, 31.39, 21.73, 31.06, 23.48, 29.98,
      23.48, 29.58, 23.15, 29.38, 23.21, 29.18, 24.09, 29.11, 24.69, 28.70, 25.23, 27.43,
      26.37, 25.61, 26.37, 25.28, 25.63, 25.21, 25.37, 25.01, 25.63, 24.60, 26.37, 24.27,
      26.24, 23.80,
    ],
  ];
  const EAR_DARK_R = [
    [
      60.40, 9.68, 59.12, 10.08, 57.78, 10.68, 55.29, 12.36, 55.09, 12.63, 54.62, 12.90,
      54.35, 13.51, 53.07, 14.79, 52.06, 15.53, 52.06, 15.73, 51.52, 16.20, 51.46, 16.40,
      51.19, 16.40, 51.12, 16.06, 49.98, 15.73, 49.77, 15.79, 49.57, 15.66, 49.37, 15.73,
      48.83, 15.53, 48.63, 15.59, 48.63, 16.13, 49.24, 16.67, 49.57, 16.47, 50.04, 16.47,
      50.24, 16.60, 50.18, 17.07, 50.51, 17.27, 50.58, 17.95, 50.24, 18.42, 50.24, 18.69,
      50.92, 19.16, 53.74, 20.10, 53.88, 20.03, 54.41, 18.69, 56.10, 15.86, 57.44, 14.18,
      58.85, 12.77, 59.66, 12.16, 60.53, 11.76, 61.07, 11.76, 61.74, 12.36, 62.35, 13.98,
      62.62, 15.19, 62.82, 16.74, 62.82, 18.69, 62.48, 20.64, 61.34, 23.93, 61.54, 24.07,
      63.22, 24.27, 64.50, 24.87, 64.50, 25.07, 64.30, 25.21, 63.22, 25.28, 62.68, 25.48,
      62.48, 25.68, 62.48, 25.95, 64.03, 26.62, 64.16, 27.02, 65.17, 27.76, 65.11, 27.97,
      64.77, 28.10, 64.77, 28.30, 65.64, 29.44, 66.59, 29.85, 67.46, 29.92, 67.66, 30.05,
      67.59, 30.25, 67.12, 30.45, 66.52, 30.52, 66.38, 30.72, 68.20, 31.53, 68.60, 31.87,
      68.60, 32.07, 68.13, 32.34, 67.06, 32.54, 67.06, 32.74, 68.27, 33.75, 69.07, 34.62,
      69.68, 35.63, 69.88, 36.30, 69.88, 36.91, 69.68, 37.04, 68.33, 37.04, 68.54, 37.31,
      69.48, 37.78, 69.88, 38.19, 69.88, 38.46, 69.34, 38.72, 68.20, 38.52, 68.00, 38.59,
      68.00, 38.72, 68.94, 39.73, 69.41, 40.54, 69.75, 42.49, 69.54, 42.62, 69.41, 42.56,
      69.01, 41.41, 68.74, 41.28, 68.54, 41.35, 68.87, 44.51, 68.60, 44.64, 67.80, 44.04,
      67.66, 44.10, 67.73, 44.51, 67.53, 44.71, 67.66, 45.11, 68.27, 45.78, 68.80, 44.91,
      69.34, 44.78, 69.41, 43.77, 69.95, 43.43, 70.01, 42.83, 70.22, 42.62, 70.22, 41.48,
      70.08, 40.81, 69.34, 39.40, 69.34, 39.19, 70.15, 38.86, 70.42, 38.52, 70.42, 37.98,
      70.08, 37.58, 70.08, 37.38, 70.42, 37.04, 70.49, 36.24, 70.08, 35.03, 69.75, 34.49,
      68.27, 32.94, 68.33, 32.74, 69.14, 32.47, 69.41, 32.13, 69.34, 31.66, 69.01, 31.33,
      67.93, 30.79, 67.93, 30.66, 68.60, 30.12, 68.60, 29.51, 68.33, 29.31, 67.12, 29.38,
      66.38, 29.18, 65.98, 28.91, 66.18, 28.64, 66.18, 28.23, 65.78, 27.76, 65.78, 27.56,
      65.98, 27.43, 65.85, 26.96, 65.51, 26.62, 64.50, 26.02, 64.57, 25.81, 65.04, 25.61,
      65.31, 25.34, 65.31, 24.67, 64.77, 24.13, 64.03, 23.80, 63.76, 23.86, 63.42, 23.59,
      63.90, 20.50, 63.96, 16.94, 64.10, 16.87, 64.03, 15.59, 63.90, 15.53, 63.83, 15.05,
      63.96, 14.99, 63.96, 14.38, 63.83, 14.31, 63.83, 13.71, 63.56, 13.31, 63.42, 11.96,
      63.69, 11.83, 63.63, 11.29, 63.09, 10.21, 62.42, 9.81, 62.35, 9.61, 62.01, 9.54,
      61.68, 9.74, 61.27, 9.61,
    ],
    [
      68.13, 63.47, 67.93, 63.40, 67.53, 63.60, 67.93, 65.02, 68.20, 67.24, 68.20, 69.05,
      67.93, 70.80, 68.13, 72.08, 68.13, 73.02, 67.80, 73.22, 66.99, 73.09, 66.65, 73.15,
      66.92, 73.56, 67.46, 73.76, 67.59, 73.96, 67.53, 74.30, 67.32, 74.43, 66.38, 74.50,
      66.45, 75.04, 66.85, 75.71, 66.85, 76.04, 66.65, 76.18, 65.98, 76.18, 65.24, 76.65,
      64.37, 76.65, 64.03, 76.51, 63.96, 76.25, 63.76, 76.18, 62.35, 76.85, 61.21, 77.12,
      59.73, 77.12, 58.99, 76.99, 58.72, 76.78, 58.72, 75.64, 58.52, 74.83, 58.11, 74.09,
      57.78, 73.76, 57.71, 73.29, 57.44, 73.15, 57.24, 73.35, 57.31, 73.83, 57.91, 74.50,
      58.31, 75.71, 58.25, 76.58, 57.91, 77.19, 57.78, 77.93, 58.11, 77.93, 58.58, 77.46,
      60.80, 77.73, 61.54, 77.66, 62.68, 77.25, 63.29, 77.19, 63.63, 76.92, 64.37, 77.19,
      65.51, 77.12, 66.38, 76.72, 66.85, 76.65, 67.32, 76.31, 67.39, 75.64, 67.06, 75.10,
      67.73, 74.83, 68.06, 74.50, 68.06, 73.83, 68.80, 73.15, 68.87, 71.20, 70.75, 70.40,
      70.75, 70.26, 70.42, 70.06, 70.62, 69.72, 70.49, 69.52, 69.01, 70.06, 68.80, 69.92,
      68.67, 66.50,
    ],
  ];
  const EAR_PINK_L = [
    [
      28.93, 11.76, 28.39, 11.89, 27.99, 12.50, 27.58, 13.78, 27.45, 14.52, 27.52, 14.92,
      27.38, 14.99, 27.32, 15.73, 27.38, 19.49, 27.92, 22.05, 28.32, 23.19, 28.53, 23.33,
      28.93, 23.19, 28.66, 22.79, 28.66, 22.32, 29.13, 21.64, 29.94, 21.24, 31.35, 20.90,
      31.22, 20.70, 28.86, 20.70, 27.92, 20.37, 27.92, 20.23, 28.32, 19.96, 29.87, 19.29,
      29.80, 19.09, 29.27, 18.82, 29.33, 18.22, 30.74, 17.95, 29.80, 16.53, 29.80, 16.33,
      30.00, 16.20, 31.55, 16.20, 32.90, 16.67, 34.17, 17.48, 34.31, 17.41, 33.30, 15.59,
      31.75, 13.64, 30.00, 12.16,
    ],
  ];
  const EAR_PINK_R = [
    [
      60.80, 11.83, 60.26, 11.96, 59.32, 12.50, 57.91, 13.78, 56.30, 15.73, 55.49, 16.94,
      55.36, 17.41, 55.49, 17.48, 57.31, 16.60, 57.78, 16.74, 58.85, 16.33, 59.12, 16.47,
      58.85, 16.94, 59.46, 17.07, 59.52, 17.34, 58.92, 18.15, 59.05, 18.22, 59.26, 18.08,
      59.46, 18.35, 58.31, 18.75, 58.05, 18.95, 58.05, 19.09, 60.20, 19.09, 60.94, 19.29,
      60.94, 19.49, 60.73, 19.63, 60.26, 19.63, 59.73, 19.83, 59.73, 19.96, 60.06, 20.17,
      59.79, 20.57, 60.26, 20.70, 60.33, 20.97, 60.13, 21.11, 59.39, 21.17, 59.12, 21.31,
      59.05, 21.51, 59.32, 21.71, 60.67, 21.51, 61.41, 21.58, 61.47, 21.91, 61.21, 22.12,
      60.06, 22.18, 60.26, 22.65, 60.80, 22.85, 60.73, 23.39, 61.07, 23.39, 61.27, 23.53,
      61.41, 23.46, 62.08, 21.64, 62.48, 20.23, 62.68, 19.02, 62.68, 16.47, 62.28, 14.11,
      61.88, 12.90, 61.54, 12.23, 61.27, 11.96,
    ],
  ];
  const NOSE_POLY = [
  ];

  let BODY_D = null;
  function bodyPath() {
    if (BODY_D) return BODY_D;
    const n = (v) => (Math.round(v * 100) / 100).toString();
    let d = 'M' + n(BODY_PTS[0]) + ' ' + n(BODY_PTS[1]);
    for (let i = 2; i < BODY_PTS.length; i += 2) d += ' L' + n(BODY_PTS[i]) + ' ' + n(BODY_PTS[i + 1]);
    BODY_D = d + ' Z';
    return BODY_D;
  }

  /* ---- palette, sampled off the colour reference ---- */
  const PAL = {
    outline:   '#8B664B',
    outlineDk: '#6D4A33',
    cream:     '#FBF1E4',
    shade:     '#F1E2D2',
    mask:      '#D5B8A3',
    maskDk:    '#C9A488',
    tail:      '#DBB790',
    tailDk:    '#C09978',
    earIn:     '#F0B3A9',
    eyeRing:   '#D19853',
    eyeDark:   '#422C1F',
    pupil:     '#2A1A12',
    nose:      '#E8A0A0',
    mouth:     '#5A2E22',
    blush:     '#F4A9A0',
    white:     '#FFFFFF',
    // props shared with pet.js (tree, paper, keyboard, zzz)
    pink:      '#F7A0B4',
    bark:      '#A87850',
    barkDk:    '#86593A',
    leaf:      '#7FBD5C',
    leafDk:    '#5F9B43',
    leafLt:    '#A3D67F',
    paper:     '#FFFFFF',
    paperLn:   '#DCE3EC',
    key:       '#3A3F4A',
    keyTop:    '#59606E',
    zzz:       '#9AA9C0',
  };

  /* ---- rig frame: ground 79 and height 70 match Mikan's, so both cats read the
   * same size on screen ---- */
  const G = {
    cx: 45,
    ground: 79,
    bodyY: -11,
    headY: -43,          // head centre (45, 36)
    pawX: 7.85,
    pawY: -1.9,          // front paws at (45 +- 7.85, 77.1)
    tailX: 26.5,         // tail root inside the body at (71.5, 69)
    tailY: -10,
  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };
  const HEAD = { x: G.cx, y: G.ground + G.headY };
  const EYE_POS = { dx: 8.30, y: 35.20, gaze: 0.85 };
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };
  const TAIL_SEGMENTS = 18;

  const n = (v) => (Math.round(v * 100) / 100).toString();

  function path(d, fill, outlined, extra) {
    return '<path d="' + d + '" fill="' + fill + '"' + (outlined ? outAttr() : '') +
      ' ' + (extra || '') + '/>';
  }

  function ellipse(cx, cy, rx, ry, fill, outlined, extra) {
    return '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) +
      '" fill="' + fill + '"' + (outlined ? outAttr() : '') + ' ' + (extra || '') + '/>';
  }

  function stroke(d, colour, w, extra) {
    return '<path d="' + d + '" fill="none" stroke="' + colour + '" stroke-width="' + w +
      '" stroke-linecap="round" stroke-linejoin="round" ' + (extra || '') + '/>';
  }

  /* Contour weight: the reference's line is 4.5 px on an 807 px tall cat, i.e. 0.39
   * art units visible. paint-order keeps the fill over the stroke, so 0.8 shows 0.4. */
  function outAttr() {
    return 'stroke="' + PAL.outline + '" stroke-width="0.8" stroke-linejoin="round" ' +
      'paint-order="stroke"';
  }

  function polyPath(polys) {
    let d = '';
    for (const flat of polys) {
      d += 'M' + n(flat[0]) + ' ' + n(flat[1]);
      for (let i = 2; i < flat.length; i += 2) d += ' L' + n(flat[i]) + ' ' + n(flat[i + 1]);
      d += ' Z ';
    }
    return d;
  }

  /* helpers pet.js uses for the tree effect */
  function blob(x, y, w, h, r) {
    const pts = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push([x + Math.sign(ca) * Math.pow(Math.abs(ca), 2 / r) * w,
                y + Math.sign(sa) * Math.pow(Math.abs(sa), 2 / r) * h]);
    }
    return pts;
  }

  function toSvg(pts, fill) {
    if (!pts || !pts.length) return '';
    let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
    for (let i = 1; i < pts.length; i++) d += ' L' + n(pts[i][0]) + ' ' + n(pts[i][1]);
    return '<path d="' + d + ' Z" fill="' + fill + '"/>';
  }

  const dilate = (pts, k) => pts.map((p) => [p[0] * k, p[1] * k]);

  /* ======================= pieces ======================= */

  /* The tan points, straight from the traced polygons, plus the nose. The trace
   * classified nothing as "nose" (it is too small and too close to the mouth line),
   * so the nose is drawn parametrically at the measured spot. */
  function buildMask() {
    let s = path(polyPath(TAN_POLY), PAL.mask, false);
    if (NOSE_POLY.length) s += path(polyPath(NOSE_POLY), PAL.nose, false);
    const nx = HEAD.x;
    const ny = HEAD.y + 0.4;
    s += path('M' + n(nx - 1.75) + ' ' + n(ny - 0.55) + ' Q' + n(nx) + ' ' + n(ny - 1.5) + ' ' +
      n(nx + 1.75) + ' ' + n(ny - 0.55) + ' Q' + n(nx + 0.75) + ' ' + n(ny + 1.45) + ' ' +
      n(nx) + ' ' + n(ny + 1.55) + ' Q' + n(nx - 0.75) + ' ' + n(ny + 1.45) + ' ' +
      n(nx - 1.75) + ' ' + n(ny - 0.55) + ' Z', PAL.nose, false);
    s += stroke('M' + n(nx - 1.35) + ' ' + n(ny + 0.55) + ' Q' + n(nx) + ' ' + n(ny - 0.1) + ' ' +
      n(nx + 1.35) + ' ' + n(ny + 0.55), PAL.mouth, 0.45, 'opacity="0.5"');
    return s;
  }

  /* The ear's own decoration: the thick dark band along its outer edge and the pink
   * inside.
   *
   * These are STATIC, and deliberately not inside #earL / #earR. The ear's outer
   * boundary is part of the traced silhouette, which never moves; rotating the band
   * inside a fixed ear left the band sitting a few degrees away from the silhouette's
   * own edge, and that reads as TWO outlines on the ear. The rig still gets its
   * #earL / #earR groups (see build) but they stay empty, so nothing moves.
   */
  function buildEarDeco(side) {
    const dark = side < 0 ? EAR_DARK_L : EAR_DARK_R;
    const pink = side < 0 ? EAR_PINK_L : EAR_PINK_R;
    let s = '';
    if (pink.length) s += path(polyPath(pink), PAL.earIn, false);
    if (dark.length) s += path(polyPath(dark), PAL.outlineDk, false);
    return s;
  }

  /* Eyes: the reference's are big dark discs with a thin warm ring and two
   * highlights. Iris measured 10.5 x 8.9 art units. */
  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const ex = HEAD.x + side * EYE_POS.dx;
      const ey = EYE_POS.y;
      s += '<g id="eye' + id + '" class="eye">';
      s += ellipse(ex, ey, 5.45, 4.70, PAL.outlineDk, false, 'opacity="0.85"');
      s += ellipse(ex, ey, 5.20, 4.45, PAL.eyeRing);
      s += ellipse(ex, ey - 0.1, 4.85, 4.10, PAL.eyeDark);
      s += '<g id="pupil' + id + '">';
      s += ellipse(ex, ey + 0.1, 2.80, 2.30, PAL.pupil);
      s += ellipse(ex - 1.45, ey - 1.30, 1.55, 1.35, PAL.white);
      s += ellipse(ex + side * 1.25, ey + 1.30, 0.70, 0.60, PAL.white, false, 'opacity="0.95"');
      s += '</g>';
      s += '</g>';
      s += '<g id="eye' + id + 'Shut" opacity="0">';
      s += stroke('M' + n(ex - 3.1) + ' ' + n(ey + 0.4) + ' Q' + n(ex) + ' ' + n(ey + 2.7) + ' ' +
        n(ex + 3.1) + ' ' + n(ey + 0.4), PAL.outlineDk, 1.15);
      s += '</g>';
      s += '<g id="blush' + id + '" opacity="0">';
      s += ellipse(ex + side * 2.4, ey + 5.0, 3.0, 1.7, PAL.blush, false, 'opacity="0.5"');
      s += '</g>';
    }
    // mouth: the reference's small pair of arcs below the nose
    const nx = HEAD.x;
    const ny = HEAD.y + 2.6;
    s += '<g id="mouthShut">';
    s += stroke('M' + n(nx) + ' ' + n(ny) + ' Q' + n(nx - 1.5) + ' ' + n(ny + 2.0) + ' ' +
      n(nx - 3.0) + ' ' + n(ny + 0.5), PAL.mouth, 0.6, 'opacity="0.85"');
    s += stroke('M' + n(nx) + ' ' + n(ny) + ' Q' + n(nx + 1.5) + ' ' + n(ny + 2.0) + ' ' +
      n(nx + 3.0) + ' ' + n(ny + 0.5), PAL.mouth, 0.6, 'opacity="0.85"');
    s += '</g>';
    s += '<g id="mouthOpenG" opacity="0">';
    s += path('M' + n(nx - 2.8) + ' ' + n(ny - 0.4) + ' Q' + n(nx) + ' ' + n(ny - 1.0) + ' ' +
      n(nx + 2.8) + ' ' + n(ny - 0.4) + ' C' + n(nx + 2.4) + ' ' + n(ny + 2.8) + ' ' +
      n(nx + 1.0) + ' ' + n(ny + 3.8) + ' ' + n(nx) + ' ' + n(ny + 3.8) + ' C' +
      n(nx - 1.0) + ' ' + n(ny + 3.8) + ' ' + n(nx - 2.4) + ' ' + n(ny + 2.8) + ' ' +
      n(nx - 2.8) + ' ' + n(ny - 0.4) + ' Z', PAL.mouth, false);
    s += ellipse(nx, ny + 2.6, 1.6, 1.0, PAL.pink, false);
    s += '</g>';
    // whiskers
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const wy = HEAD.y + 4.6 + i * 2.1;
        const wl = 8.4 - i * 0.9;
        s += stroke('M' + n(HEAD.x + side * 8.8) + ' ' + n(wy) +
          ' Q' + n(HEAD.x + side * (8.8 + wl * 0.5)) + ' ' + n(wy - 0.9 + i * 0.5) + ' ' +
          n(HEAD.x + side * (8.8 + wl)) + ' ' + n(wy - 2.2 + i * 0.9),
          PAL.outlineDk, 0.55, 'opacity="0.62"');
      }
    }
    return s;
  }

  /* Front paw.
   *
   * The reference does not draw the paw as a separate lobe: the leg simply ends in a
   * rounded tip (that round end IS the traced silhouette's edge), with one shallow arc
   * across the leg and three short toe lines under it. So nothing is filled and no
   * outline is drawn here - only those four lines.
   *
   * The cap is NOT cut out of the silhouette any more. Cutting it deleted the leg's
   * rounded end, and faking it back with a filled shape showed as a pale rectangle.
   * These lines live in #pawL / #pawR so the rig can carry them up with a raised leg.
   */
  function buildPaw(side) {
    const cx = G.cx + side * G.pawX;
    const cy = G.ground + G.pawY;
    const rx = 4.5;
    const ry = 2.75;
    let s = stroke('M' + n(cx - rx * 0.92) + ' ' + n(cy - ry * 0.55) +
      ' Q' + n(cx) + ' ' + n(cy + ry * 0.15) + ' ' + n(cx + rx * 0.92) + ' ' + n(cy - ry * 0.55),
      PAL.outline, 0.7, 'opacity="0.55"');
    for (const k of [-0.5, 0, 0.5]) {
      s += stroke('M' + n(cx + k * rx * 0.5) + ' ' + n(cy + ry * 0.1) + ' L' + n(cx + k * rx * 0.85) +
        ' ' + n(cy + ry * 0.85), PAL.outline, 0.6, 'opacity="0.5"');
    }
    return s;
  }

  /* Raised leg for grooming. The inner path must NOT be called armL/armR: those are
   * the wrapper groups, and a duplicate id makes pet.js drive the wrong element. */
  function buildArm(side) {
    const id = side < 0 ? 'L' : 'R';
    return '<path id="arm' + id + 'Out" fill="none" stroke="' + PAL.outline +
      '" stroke-width="4.6" stroke-linecap="round" opacity="0"/>' +
      '<path id="arm' + id + 'In" fill="none" stroke="' + PAL.cream +
      '" stroke-width="3.3" stroke-linecap="round" opacity="0"/>';
  }

  /* Tail: a solid tan plume, darker where the body hides it.
   *
   * Built as ONE ribbon, not as a chain of circles. A circle chain cannot taper into
   * an organic plume: consecutive circles leave a scalloped edge and the three chain
   * joints show as bends. Here the rig hands over the centreline and this module
   * offsets it by a radius profile and runs a Catmull-Rom through the result, so the
   * outline is a single smooth curve.
   *
   * Two paths share the geometry: the "under" one, a rim wider by the contour weight,
   * and the coat on top of it. */
  function tailRadiusAt(i, t) {
    // root 3.6 -> belly 4.7 -> tip 3.45. The belly is the widest point: when the tip
    // is widest the round cap turns the whole tail into a paddle. The tip still has to
    // be full, which is why it only loses 0.15 against the root.
    const belly = Math.sin(Math.PI * Math.min(1, t * 1.05));
    return 3.6 + belly * 1.1 - t * 0.15;
  }

  /* Catmull-Rom through the points, emitted as cubic beziers. */
  function spline(pts) {
    if (pts.length < 2) return '';
    let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + n(c1x) + ' ' + n(c1y) + ' ' + n(c2x) + ' ' + n(c2y) + ' ' + n(p2[0]) + ' ' + n(p2[1]);
    }
    return d;
  }

  /* One side of the ribbon, offset by `pad` from the centreline. */
  function ribbonSide(pts, radius, pad) {
    const left = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x;
      let ty = b.y - a.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      const r = radius[i] + pad;
      // normal is the tangent turned -90 degrees
      left.push([pts[i].x + ty * r, pts[i].y - tx * r]);
    }
    return left;
  }

  function ribbonPath(centre, pad) {
    const radius = centre.map((p, i) => tailRadiusAt(i, p.t));
    const left = ribbonSide(centre, radius, pad);
    const right = ribbonSide(centre, radius, pad).map((p, i) => {
      // mirror back across the centreline
      const c = centre[i];
      return [c.x * 2 - p[0], c.y * 2 - p[1]];
    });
    right.reverse();
    const tipR = radius[radius.length - 1] + pad;
    // along one side, round the tip, back along the other, closed at the root (which
    // is buried in the body, so the straight root edge never shows)
    return spline(left) +
      ' A' + n(tipR) + ' ' + n(tipR) + ' 0 0 1' +
      ' ' + n(right[0][0]) + ' ' + n(right[0][1]) +
      spline(right).replace(/^M[^C]+/, '') +
      ' Z';
  }

  function buildTail() {
    // the ribbon paths are filled by the rig every frame
    return '<path id="tailRibbon" fill="' + PAL.outline + '" d=""/>' +
      '<path id="tailRibbonCore" fill="' + PAL.tail + '" d=""/>';
  }

  function tailRibbon(centre) {
    return {
      under: ribbonPath(centre, 0.8),
      core: ribbonPath(centre, 0),
    };
  }

  /* ======================= assemble ======================= */

  function build(scene, defs) {
    const d = bodyPath();
    defs.innerHTML =
      '<clipPath id="clip-body"><path d="' + d + '"/></clipPath>' +
      '<clipPath id="clip-head"><path d="' + d + '"/></clipPath>';

    scene.innerHTML =
      '<g id="tailG">' + buildTail() + '</g>' +
      '<g id="bodyW">' +
        '<g clip-path="url(#clip-body)">' +
          path(d, PAL.cream, false) +
          // no shade blob down here: the paws are separate shapes filled with the
          // plain coat colour, and any tint under them shows as a pale patch
          '' +
          // the ear decoration sits with the static silhouette, not in #earL/#earR
          buildEarDeco(-1) + buildEarDeco(1) +
          '<g id="headW">' + buildMask() + buildFace() + '</g>' +
        '</g>' +
        // pet.js wants these groups to exist and will transform them; empty on
        // purpose, see buildEarDeco
        '<g id="earL"></g><g id="earR"></g>' +
        // the outline, drawn last and never animated: this IS the traced shape
        '<path d="' + d + '" fill="none" stroke="' + PAL.outline +
          '" stroke-width="1.15" stroke-linejoin="round"/>' +
        '<g id="haunchL"></g><g id="haunchR"></g>' +
        '<g id="pawL">' + buildPaw(-1) + '</g>' +
        '<g id="pawR">' + buildPaw(1) + '</g>' +
      '</g>' +
      '<g id="limbs">' +
        '<g id="armL">' + buildArm(-1) + '</g>' +
        '<g id="armR">' + buildArm(1) + '</g>' +
      '</g>';
  }

  window.MikanArtRagdoll = {
    PIXEL: false,
    configure: () => {},
    breeds: () => ['ragdoll'],
    // one smooth ribbon for the tail instead of a chain of circles
    TAIL_RIBBON: true,
    tailRibbon,
    tailRadiusAt,
    // The head outline is the traced silhouette and cannot change shape, so the rig
    // must not squash, rotate OR translate the face inside it - all three only slide
    // and warp the markings on a head whose outline stays put. The body's own
    // bodySX/bodySY still squash the whole cat (outline and face together), which is
    // what makes a crouch read; the eyes still track the cursor.
    HEAD_SQUEEZE: false,
    HEAD_ROTATE: false,
    HEAD_TRANSLATE: false,
    PAL,
    EYE: { iris: PAL.eyeRing, irisShade: PAL.eyeRing, pupil: PAL.pupil },
    EYE_POS,
    EAR_PIVOT: { dx: 10.2, y: 21 },
    MOUTH: { x: HEAD.x, y: HEAD.y + 4.5 },
    SHOULDER: { L: { x: 37, y: 60 }, R: { x: 53, y: 60 } },
    TAIL_LEN: 9.6,
    TAIL_CURVE: [0.08, 0.26],
    TAIL_ANGLE_OFFSET: -14,
    TAIL_Y_OFF: 0,
    G,
    BODY,
    HEAD,
    BASE_SCALE,
    HEAD_SCREEN,
    TAIL_SEGMENTS,
    build,
    blob,
    dilate,
    toSvg,
  };
})();
