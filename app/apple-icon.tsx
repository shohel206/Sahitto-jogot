
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #070d1f 0%, #0f2544 55%, #1e1b4b 100%)",
          borderRadius: 96,
          position: "relative",
        }}
      >
        <svg
          width="430"
          height="430"
          viewBox="0 0 512 512"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="goldAppleGrad" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="applePageLeft" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#dbeafe" />
            </linearGradient>
            <linearGradient id="applePageRight" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#bae6fd" />
            </linearGradient>
            <linearGradient id="appleLotus" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#e11d48" />
            </linearGradient>
          </defs>

          <rect
            x="32"
            y="32"
            width="448"
            height="448"
            rx="112"
            fill="none"
            stroke="url(#goldAppleGrad)"
            strokeOpacity="0.6"
            strokeWidth="6"
          />

          <path
            d="M256 72 L263 90 L281 97 L263 104 L256 122 L249 104 L231 97 L249 90 Z"
            fill="url(#goldAppleGrad)"
          />

          <path
            d="M256 372 C220 372, 192 398, 188 426 C216 426, 240 410, 256 388 C272 410, 296 426, 324 426 C320 398, 292 372, 256 372 Z"
            fill="url(#appleLotus)"
          />

          <path
            d="M92 336 C144 314, 206 320, 256 360 L256 224 C206 184, 144 180, 92 204 Z"
            fill="url(#applePageLeft)"
          />
          <path
            d="M420 336 C368 314, 306 320, 256 360 L256 224 C306 184, 368 180, 420 204 Z"
            fill="url(#applePageRight)"
          />

          <g stroke="#64748b" strokeWidth="5" strokeLinecap="round" opacity="0.4">
            <line x1="130" y1="242" x2="222" y2="256" />
            <line x1="130" y1="270" x2="222" y2="284" />
            <line x1="382" y1="242" x2="290" y2="256" />
            <line x1="382" y1="270" x2="290" y2="284" />
          </g>

          <path
            d="M256 104 L306 204 L280 258 L256 245 L232 258 L206 204 Z"
            fill="url(#goldAppleGrad)"
            stroke="#fef9c3"
            strokeWidth="3"
          />
          <circle cx="256" cy="192" r="12" fill="#0f172a" />
          <line
            x1="256"
            y1="204"
            x2="256"
            y2="250"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
