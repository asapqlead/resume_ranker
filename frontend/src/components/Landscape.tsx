// Deterministic ridgelines and tree silhouettes keep the scene stable on re-render.
import { memo } from "react";

function ridge(points: number[], roughness: number, forest = 0) {
  let seed = points[0];
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let path = "M0 330";
  const step = 800 / (points.length - 1);
  let offset = 0;
  for (let x = 0; x < 800; x += 2) {
    const i = Math.floor(x / step);
    offset = offset * 0.85 + (random() - 0.5) * roughness;
    const y = Math.round(
      points[i] + (points[i + 1] - points[i]) * (x / step - i) + offset,
    );
    path += "L" + x + " " + y;
    if (forest) {
      const height = Math.round(forest * (0.15 + random() ** 3));
      path += "l1 -" + height + " 1 " + height;
    }
  }
  return path + "L800 330Z";
}

export const Landscape = memo(function Landscape() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 320"
      preserveAspectRatio="xMaxYMax slice"
      className="scenery"
    >
      <defs>
        <linearGradient id="dawn" x2="0" y2="1">
          <stop stopColor="#ffb492" />
          <stop offset=".52" stopColor="#ffe0ae" />
          <stop offset="1" stopColor="#ffa677" />
        </linearGradient>
        <radialGradient id="haze">
          <stop stopColor="#fff7cb" />
          <stop offset="1" stopColor="#ffeab5" stopOpacity="0" />
        </radialGradient>
        <path
          id="fir"
          d="M0 0L-4 21L-2 19L-8 35L-4 33L-11 49L-6 46L-14 62L-8 60L-17 77L-10 74L-20 94L-2 90V104H2V90L18 95L10 74L16 77L7 59L13 63L6 45L10 49L4 31L7 34L2 18L4 21Z"
        />
        <path id="bird" d="M0 0Q7 0 11 5Q13 -1 22 -3Q14 1 11 9Q7 3 0 0" />
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".68"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <path fill="url(#dawn)" d="M0 0H800V320H0Z" />
      <circle cx="534" cy="123" r="237" fill="url(#haze)" />
      <circle cx="534" cy="123" r="71" fill="#fff9dc" />
      <g fill="#fff4d9" opacity=".55">
        <path d="M580 69l62 -6 17 -7 25 1 20 -7 35 2 61 -10v22Z" />
        <path d="M180 96l115 -18 41 3 58 8 -94 -1Z M348 116l62 -8 48 4Z M624 86l123 -10 53 2Z" />
      </g>
      <path
        fill="#ffbd85"
        d={ridge(
          [
            182, 161, 147, 165, 137, 111, 136, 159, 142, 121, 143, 163, 151,
            136, 105, 90, 74,
          ],
          5,
        )}
      />
      <path
        fill="#fa9866"
        d={ridge(
          [
            173, 190, 175, 157, 169, 152, 173, 147, 169, 182, 177, 159, 142,
            123, 107, 117, 93,
          ],
          4,
        )}
      />
      <path
        fill="#ec7651"
        d={ridge(
          [
            184, 174, 170, 187, 176, 196, 186, 167, 184, 197, 206, 192, 168,
            177, 150, 137, 118,
          ],
          3,
          5,
        )}
      />
      <path
        fill="#c95138"
        d={ridge(
          [
            190, 186, 178, 203, 195, 178, 204, 222, 218, 236, 222, 211, 197,
            177, 183, 160, 157,
          ],
          3,
          9,
        )}
      />
      <path
        fill="#95342a"
        d={ridge(
          [
            205, 195, 191, 213, 226, 219, 229, 252, 263, 255, 232, 225, 206,
            190, 186, 157, 130,
          ],
          2,
          17,
        )}
      />
      <g fill="#59252a">
        <path
          d={ridge(
            [
              225, 219, 224, 220, 242, 238, 263, 271, 287, 298, 278, 261, 252,
              223, 214, 191, 167,
            ],
            3,
            21,
          )}
        />
        <g transform="translate(638 158)" stroke="#59252a">
          <path
            d="M-15 69L-9 7H9L16 67M-10 18L13 48M10 18L-13 48M-10 17H10M-13 48H13"
            strokeWidth="3"
            fill="none"
          />
          <path d="M-21 7H21V11H-21Z M-17 -10L0 -18L17 -10Z M-12 -9H12V6H-12Z" />
          <path d="M-20 7V-1H20V7M-8 -13V-27" fill="none" />
          <path
            fill="#ffb778"
            d="M-10 -8H-4V-2H-10Z M-3 -8H3V-2H-3Z M4 -8H10V-2H4Z"
          />
        </g>
        {Array.from({ length: 34 }, (_, i) => (
          <use
            key={i}
            href="#fir"
            transform={`translate(${670 + i * 4} ${228 - i * 1.4}) scale(${0.21 + 0.44 * Math.sin(i * 13) ** 4}) translate(0 -95)`}
          />
        ))}
      </g>
      <g fill="#341f28">
        <path
          d={ridge(
            [
              243, 246, 236, 249, 241, 269, 285, 301, 321, 334, 330, 318, 292,
              286, 258, 241, 222,
            ],
            2,
            18,
          )}
        />
        {[
          [579, 255, 0.48],
          [602, 265, 0.32],
          [670, 192, 0.9],
          [695, 207, 0.52],
          [722, 137, 1.2],
          [744, 169, 0.8],
          [763, 86, 1.65],
          [791, 126, 1.19],
          [409, 265, 0.7],
          [378, 232, 0.92],
          [352, 248, 0.61],
          [320, 206, 1.04],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href="#fir"
            transform={`translate(${x} ${y}) scale(${s})`}
          />
        ))}
        <use href="#bird" transform="translate(412 62) rotate(-10) scale(.9)" />
        <use href="#bird" transform="translate(444 43) rotate(13) scale(.65)" />
        <use href="#bird" transform="translate(384 51) scale(.52)" />
        <use href="#bird" transform="translate(465 72) scale(.43)" />
      </g>
      <path filter="url(#grain)" opacity=".16" d="M0 0H800V320H0Z" />
    </svg>
  );
});
