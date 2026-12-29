// Close-up artwork for the keyboard and pointer inspection view. All labels come from the day.
import { bands } from "../shared/desk.ts";
import { useGameState, useWork } from "../shared/hooks.ts";
import { coffeeHelps, subject } from "../shared/state.ts";
import { formatTime } from "../shared/time.ts";
import { short } from "../shared/work.ts";
import css from "./Desk.module.css";

export function DeskStill({ cup }: { cup: boolean }) {
  const d = useGameState((s) => s.desk);
  const { decor } = d;
  const lit = decor.lamp;
  const name = useGameState((s) => s.player.name);
  const deployed = useGameState((s) => s.computer.deployed);
  const minute = useGameState((s) => Math.floor(s.clock.minutes));
  const dark = minute >= 17 * 60;
  const time = formatTime(minute);
  const hot = useGameState(coffeeHelps) && cup;
  const id = useGameState(subject);
  const line = (id && d.pins[id]) || "Pin a thought";
  const work = useWork();
  const job = work.builds.findLast((b) => b.mission === id) ?? work.builds.at(-1);
  return (
    <svg
      viewBox="0 0 1000 600"
      className={css.still}
      data-dark={dark}
      data-lit={lit}
      role="img"
      aria-label="Your desk at Third Prairie Savings Bank"
    >
      <defs>
        <linearGradient id="womm-sky" x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset="1" stopColor="var(--horizon)" />
        </linearGradient>
        <linearGradient id="womm-panel" x2="0.7" y2="1">
          <stop stopColor="var(--wall)" />
          <stop offset="1" stopColor="var(--felt)" />
        </linearGradient>
        <linearGradient id="womm-deskWood" x2=".2" y2="1">
          <stop stopColor="var(--wood1)" />
          <stop offset="1" stopColor="var(--wood)" />
        </linearGradient>
        <radialGradient id="womm-lampglow">
          <stop stopColor="#ffe69a" stopOpacity=".8" />
          <stop offset="1" stopColor="#ffde89" stopOpacity="0" />
        </radialGradient>
        <pattern id="womm-windows" width="19" height="18" patternUnits="userSpaceOnUse">
          <rect width="10" height="9" fill="var(--glass)" />
        </pattern>
        <pattern id="womm-weave" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0h2v2H0z" fill="#d9f1ef" opacity=".13" />
        </pattern>
        <pattern id="womm-keys" width="17" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 1H14V11H0Z" fill="#737d81" />
          <path d="M1 1h13v7H1Z" fill="#9ca3a3" />
        </pattern>
        <clipPath id="womm-imageClip">
          <path d="M0 0h88v62H0Z" />
        </clipPath>
      </defs>
      <path fill="url(#womm-sky)" d="M0 0H1000V170H0z" />
      <g visibility={!dark ? "visible" : "hidden"} fill="#fff8df" opacity=".78">
        <path d="M-30 57L8 42H69L100 20H169L208 44H245L274 57Z" />
        <path d="M381 25L402 11H443L458 0H520L554 19L602 26Z" />
        <path d="M717 49L758 31H796L825 16H879L918 39H966L1000 51Z" />
      </g>
      <g fill="var(--far)">
        <path d="M0 85h98V75h45v19h50V80h36V59h35v29h60V38h30v14h34v27h63V65h19v-9h53v35h65V74h112V51h51v40h135V62h80v22h34v78H0Z" />
      </g>
      <g>
        {[
          [0, 100, 62],
          [112, 55, 82],
          [177, 77, 37],
          [260, 77, 82],
          [352, 112, 66],
          [488, 65, 91],
          [539, 74, 35],
          [626, 44, 59],
          [674, 77, 87],
          [767, 63, 53],
          [836, 45, 71],
          [897, 138, 92],
        ].map(([x, w, y]) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height="100" fill="var(--city)" />
            <rect x={x! + 5} y={y! + 6} width={w! - 9} height="95" fill="url(#womm-windows)" opacity=".75" />
          </g>
        ))}
      </g>
      <g fill="var(--post)">
        <path d="M34 0h28v145H34zM278 0h14v148h-14zM587 0h23v151h-23zM888 0h19v146h-19z" />
        <path fill="#faf0d8" opacity=".34" d="M36 0h6v145h-6zM279 0h4v145h-4zM588 0h6v151h-6zM889 0h5v146h-5z" />
      </g>
      <path d="M0 124H1000V377H0Z" fill="url(#womm-panel)" />
      <path d="M0 124H1000V377H0Z" fill="url(#womm-weave)" />
      <path d="M0 117H1000V136H0Z" fill="var(--rail)" />
      <path d="M0 117H1000V123H0Z" fill="var(--edge)" />
      <path d="M0 62 79 125V373L0 439ZM1000 62 921 125V373L1000 439Z" fill="var(--side)" />
      <path d="M0 57 86 120V136L0 77ZM1000 57 914 120V136L1000 77Z" fill="var(--rail)" />
      <path d="M0 54 86 117V122L0 61ZM1000 54 914 117V122L1000 61Z" fill="var(--edge)" />
      <g stroke="var(--rail)" strokeWidth="8">
        <path d="M82 123V377M917 123V377M501 135V371" />
      </g>
      <path fill="url(#womm-deskWood)" d="M0 413 78 367H922L1000 413V579H0Z" />
      <path d="M0 563H1000V600H0Z" fill="var(--trim)" />
      <path d="M0 563H1000V572H0Z" fill="var(--lip)" />
      <path d="M0 589H1000V600H0Z" fill="#243636" />
      <g visibility={!dark ? "visible" : "hidden"}>
        <path fill="#fff2b1" opacity=".24" d="M0 220 170 135H337L0 336ZM245 369 650 136H869L463 369Z" />
        <path fill="#fff0b2" opacity=".45" d="M0 443 147 367H313L0 534ZM91 563 469 367H704L318 563ZM816 563 976 399 1000 417V563Z" />
      </g>
      <g visibility={lit ? "visible" : "hidden"}>
        <ellipse cx="150" cy="430" rx="292" ry="159" fill="url(#womm-lampglow)" />
        <path d="M132 273 3 441 302 428 213 249Z" fill="#ffde77" opacity=".096" />
      </g>
      <g transform="translate(108 154)">
        <rect x="2" y="5" width="191" height="54" rx="2" fill="#101c24" opacity=".23" />
        <rect width="191" height="54" rx="2" fill="#224e44" />
        <path fill="#d8ad55" d="M0 47H191V54H0Z" />
        {d.strip !== "mounted" && (
          <>
            <text x="95" y="21" fill="#fff9e4" fontSize="16" fontWeight="700" textAnchor="middle">
              New developer
            </text>
            <text x="95" y="39" fill="#e4d397" fontSize="12" textAnchor="middle">
              name plate on order
            </text>
          </>
        )}
        <g visibility={d.strip === "mounted" ? "visible" : "hidden"} transform="rotate(-3 94 24)">
          <path d="M5 6H186V40H5Z" fill="#f7f4e8" />
          <path fill="#ecd9a7" opacity=".78" d="m-5 8 19-4 9 36-19 5ZM174 2l20 5-8 39-19-3Z" />
          <text x="96" y="21" fontSize="16" fontWeight="650" textAnchor="middle" fill="#292d30">
            {name.length > 14 ? name.slice(0, 13) + "…" : name}
          </text>
          <text x="55" y="35" fontSize="11" fill="#292d30">
            New developer
          </text>
          <path visibility={d.crossed ? "visible" : "hidden"} d="M51 34l28-4m-26 1 24 3" stroke="#b23431" strokeWidth="1.8" />
        </g>
      </g>
      <g transform="translate(724 153) rotate(4)">
        <path d="M0 0H132V73H0z" fill="#203435" opacity=".25" transform="translate(4 5)" />
        <path fill="#e7e3d9" d="M0 0H132V73H0Z" />
        <path fill="#904132" d="M0 0H132V20H0Z" />
        <text x="10" y="14" fill="#fff7de" fontSize="11" fontWeight="650" letterSpacing="1.1">
          NOVEMBER 2015
        </text>
        <text x="10" y="60" fill="#233e35" fontSize="40" fontWeight="700">
          17
        </text>
        <text x="65" y="40" fontSize="10" fontWeight="650" textLength="56" lengthAdjust="spacingAndGlyphs" fill="#284039">
          TUESDAY
        </text>
        <path d="M65 47h52M65 53h43M65 59h49" stroke="#b9b8aa" strokeWidth="2" />
        <circle cx="63" cy="1" r="5" fill="#bc8732" />
      </g>
      <g transform="translate(713 252) rotate(-5)">
        <path d="M4 7H139V104H4Z" fill="#213332" opacity=".24" />
        <path d="M0 0H134V83L116 98H0Z" fill="#f8df83" />
        <path d="m116 98 1-16 17 1Z" fill="#c49c3d" />
        <path d="M0 0H134V15H0Z" fill="#e8c964" />
        <circle cx="66" cy="7" r="4.6" fill="#a94532" />
        <text x="10" y="30" fill="#675524" fontSize="11" letterSpacing="1.1" fontWeight="750">
          NEXT THING
        </text>
        <text fill="#313c3f" fontFamily="Georgia,serif" fontSize="14" fontStyle="italic">
          <tspan x="10" y="50">
            {line.slice(0, 13)}
          </tspan>
          <tspan x="10" y="67">
            {line.slice(13, 26)}
          </tspan>
          <tspan x="10" y="84">
            {line.slice(26, 36)}
            {line.length > 36 && "…"}
          </tspan>
        </text>
      </g>
      <g transform="translate(218 265) rotate(-8)">
        <path d="M0 0H66V49H0Z" fill="#e7a6a5" />
        <path d="M7 14H50M7 21H42M7 29H57" stroke="#975c62" opacity=".6" strokeWidth="3" />
        <path d="M28-5h15v14H28Z" fill="#f5e2ab" />
      </g>
      <path d="M370 411 356 365 575 369 661 420 534 451Z" fill="#332417" opacity=".22" />
      <path d="M312 386Q273 423 396 403T490 460M545 395Q685 390 744 471" stroke="#414039" strokeWidth="4" fill="none" />
      <path fill="#263139" d="M473 363h55l8 66h-72Z" />
      <path fill="#3a474e" d="M424 412H578L604 439H398Z" />
      <path d="M398 439H604V446H398Z" fill="#202a2f" />
      <g transform="translate(313 167)">
        <path fill="#151f24" d="M-5 0H373L380 8V224L375 230H0L-6 223Z" />
        <rect x="-6" y="-3" width="380" height="229" rx="6" fill="#2b373d" />
        <rect x="6" y="9" width="356" height="201" fill="#e5e7df" />
        <path fill="#25554e" d="M6 9H362V35H6Z" />
        <circle cx="19" cy="22" r="4" fill="#dfb658" />
        <text x="31" y="26.5" fontWeight="650" fontSize="13.5" fill="#fff8ea">
          Build Mule
        </text>
        <text x="351" y="26.5" fontSize="12" textAnchor="end" fill="#f0f6ed">
          {time}
        </text>
        <text x="25" y="69" fontSize="19" fontWeight="650" fill="#273936">
          {job ? (job.mission && job.mission === id ? "Build #" : "Other build #") + job.number + " · " + job.status : "No build yet"}
        </text>
        <path d="M25 84H344M25 126H344M25 167H344" stroke="#c2c8c0" strokeWidth="1.5" />
        <text x="25" y="109" fontSize="14" fill="#465d56">
          Last local run
        </text>
        <text x="25" y="151" fontSize="14" fill="#465d56">
          Test site
        </text>
        <g fontFamily="monospace" textAnchor="end" fill="#284d43" fontSize="14" fontWeight="600">
          <text x="343" y="109">
            {work.local?.outcome ?? "—"}
          </text>
          <text x="343" y="151">
            {short(deployed)}
          </text>
        </g>
        <path d="M6 185H362V210H6Z" fill="#465862" />
        <path d="M17 193h10v9H17zM100 192h7v11h-7zM192 193h9v8h-9Z" fill="#f3efdf" />
        <g fill="#fffaf1" fontSize="12">
          <text x="34" y="202">
            Mail
          </text>
          <text x="115" y="202">
            Studio
          </text>
          <text x="209" y="202">
            Tickets
          </text>
        </g>
        <rect x="335" y="216" width="11" height="4" fill="#86cc91" />
      </g>
      <g visibility={decor.photo ? "visible" : "hidden"} transform="translate(204 338) rotate(-5)">
        <path fill="#433026" opacity=".34" d="M14 84H120L141 94H-13Z" />
        <path d="M0 1H103L113 86H8Z" fill="#735343" />
        <path d="M0 0H101V82H0Z" fill="#f4e9cf" />
        <g clipPath="url(#womm-imageClip)" transform="translate(7 8)">
          {decor.photo === 3 ? (
            <>
              <rect width="88" height="62" fill="#a6b7ce" />
              <path d="M8 64 24 44 60 43 81 64Z" fill="#384854" />
              <path d="M25 45 21 25 32 10 55 9 65 19 66 33 54 49 33 48Z" fill="#ffcd40" />
              <path d="M9 34 29 28 38 36 21 41Z" fill="#e5742a" />
              <circle cx="34" cy="23" r="3.8" fill="#182932" />
              <path d="M29 46 43 52 55 46V59L43 54 29 60Z" fill="#982b27" />
            </>
          ) : decor.photo === 2 ? (
            <>
              <rect width="88" height="62" fill="#9ac8be" />
              <path d="M10 62 16 31 33 13 56 13 74 33 80 62" fill="#e3b36c" />
              <path d="M5 18 29 6 17 44 3 38ZM84 21 61 5 71 44 87 38Z" fill="#874a33" />
              <path d="M42 18 50 35 65 54 56 66H29L23 53 36 33Z" fill="#fff1c8" />
              <path d="M32 44H55L50 52H39Z" fill="#243337" />
              <circle cx="27" cy="33" r="4" fill="#243337" />
              <circle cx="61" cy="33" r="4" fill="#243337" />
            </>
          ) : (
            <>
              <rect width="88" height="62" fill="#a2c8cc" />
              <circle cx="64" cy="16" r="11" fill="#ffe198" />
              <path d="M-6 49 23 10 39 27 50 21 96 61H-6Z" fill="#415e65" />
              <path d="M13 24 23 10 36 24 24 20 18 25Z" fill="#fff5de" />
              <path d="M0 58 48 28 74 37 93 25V62H0Z" fill="#477764" />
              <path d="M0 53 30 42 95 63H0Z" fill="#8da673" />
            </>
          )}
        </g>
      </g>
      <g>
        <path d="M64 447Q-18 454 0 398" stroke="#3a413d" fill="none" strokeWidth="5" />
        <ellipse cx="117" cy="452" rx="77" ry="14" fill="#433120" opacity=".3" />
        <path fill="#253c38" d="M54 424 131 426 145 450 138 457H39L34 450Z" />
        <path fill="#527363" d="M54 419H125L145 447H34Z" />
        <path d="M84 428 57 339 129 240" strokeLinejoin="round" fill="none" stroke="#263a39" strokeWidth="13" />
        <path d="M81 424 54 339 127 240" strokeLinejoin="round" fill="none" stroke="#6f8a7b" strokeWidth="5" />
        <circle cx="57" cy="339" r="13" fill="#2c5147" />
        <circle cx="57" cy="339" r="5" fill="#d9b668" />
        <path d="M121 251 132 225 166 230 219 264 141 296Z" fill="#275647" />
        <path d="M132 225 168 228 219 264 170 281Z" fill="#497963" />
        <path d="M139 291 219 258 224 268 143 302Z" fill="#223c36" />
        <path d="M146 300 221 268 211 279 165 300Z" fill="var(--bulb)" />
        <path d="M168 291Q182 319 197 279Z" fill="var(--bulb)" />
        <path d="M94 433h24l3 7H97Z" fill="var(--bulb)" />
      </g>
      <g visibility={decor.plant ? "visible" : "hidden"} transform="translate(888 369)">
        <ellipse cx="0" cy="38" rx="62" ry="12" fill="#563e29" opacity=".3" />
        <g transform={decor.turned ? "scale(-1 1)" : undefined}>
          <path d="M-4 2-50-71-32-67-8-38 2-93 13-128 30-110 20-45 43-73 72-79 47-38 6 4Z" fill="#3c6848" />
          <path d="M0-4-24-48-53-46-79-23-32-25Z" fill="#2b5641" />
          <path d="M0-4-36-29-79-23-53-46-24-48Z" fill="#7faa61" />
          <path d="M3 2 21-38 59-43 78-14 46-22Z" fill="#6d974e" />
          <path d="M3 2 46-22 78-14 45-10Z" fill="#396043" />
          <path d="M-4 1-12-65-34-119-43-87-31-52Z" fill="#59874b" />
          <path d="M-34-119-5-84-4 1-12-65Z" fill="#97b363" />
          <path d="M2-48 13-128 30-110Z" fill="#659556" />
          <path d="M2 0 40-96 55-111 50-71 23-23Z" fill="#8cae61" />
          <path d="M2 0-6-42 6-73 15-62 14-31Z" fill="#588149" />
        </g>
        <path d="M-38-3H38L26 42H-25Z" fill="#a95136" />
        <path d="M-38-3H4L0 42H-25Z" fill="#d7764d" />
        <path d="M-45-8H44V5H-45Z" fill="#bb6142" />
        <path d="M-45-8H7V5H-45Z" fill="#ee9c65" />
      </g>
      <g visibility={cup || decor.mug > 0 ? "visible" : "hidden"} transform="translate(811 454)">
        <ellipse cx="11" cy="5" rx="43" ry="9" fill="#473329" opacity=".3" />
        <path d="M20-45Q58-55 49-23Q46-14 23-13Z" stroke="#2d5a4f" strokeWidth="9" fill="none" />
        <path d="M-31-60H31L27-4 15 0H-19L-27-4Z" fill="#e5e1cc" />
        <path d="M4-60H31L27-4 14 0H4Z" fill="#bbbcae" />
        <path d="M-30-45H30L28-18H-28Z" fill={bands[decor.mug]} />
        <path d="M-10-30-4-35 3-31 10-37V-24H-10Z" fill="#dfb95d" />
        <ellipse cy="-60" rx="31" ry="8" fill="#fff6df" />
        <ellipse cy="-59" rx="26" ry="5.7" fill={cup ? "#533328" : "#a6a695"} />
        <path
          visibility={hot ? "visible" : "hidden"}
          d="M-12-76q-13-10 0-23t-2-24M1-72q-10-9 2-20t0-17M14-82q-5-7 5-16"
          fill="none"
          stroke="#fffcea"
          strokeLinecap="round"
          strokeWidth="3"
          opacity=".84"
        />
      </g>
      <g transform="translate(696 424)">
        <ellipse cx="7" cy="9" rx="40" ry="8" fill="#56452e" opacity=".35" />
        <path d="M-29-15-11-23 14-15 35-23 29-3 17 7H-16L-31-2Z" fill="#e3a12d" />
        <path d="M-28-12-9-23 18-19 35-23 15 0-10 0Z" fill="#f0bf34" />
        <path d="M-7-12 22-14 14-5 5-4Z" fill="#ffd560" />
        <path d="M-30-21-34-35-27-46-12-49-1-43 4-29-7-16Z" fill="#ffcd41" />
        <path d="M-7-16 4-29-1-43-9-34Z" fill="#e4a12d" />
        <path d="M-28-32-46-28-39-23-26-24Z" fill="#ee6d21" />
        <circle cx="-22" cy="-36" r="3.7" fill="#25302d" />
      </g>
      <path d="M700 465 842 466 880 547H710Z" fill="#46565d" />
      <path d="M767 485 794 486 813 517 805 530H769L758 518Z" fill="#263239" />
      <path d="M767 485 793 486 809 511 762 512Z" fill="#68727a" />
      <path d="M779 485 783 500" stroke="#2d363b" strokeWidth="3" />
      <path fill="#192b32" d="M321 467H675L701 544 694 551H294L289 544Z" />
      <path fill="#3d4952" d="M322 463H673L700 544H289Z" />
      <path fill="url(#womm-keys)" d="M328 468H665L686 534H307Z" />
      <path fill="#a1a8a7" stroke="#454e53" strokeWidth="2" d="M393 519H541V533H388Z" />
      <g transform="translate(110 459) rotate(7)">
        <path d="M5 6H161L144 93H-14Z" fill="#483528" opacity=".4" />
        <path d="M2 0H156L141 84H-16Z" fill="#592c29" />
        <path d="M1 2H155L139 79H-14Z" fill="#eee5cc" />
        <path d="M2-4H158L140 73H-16Z" fill="#823b32" />
        <path d="M8-3-10 73" stroke="#562922" strokeWidth="5" />
        <text x="23" y="31" fill="#eedbb1" fontSize="15" fontWeight="600" fontFamily="Georgia">
          Training notes
        </text>
        <path d="M25 40h94" stroke="#d9b889" strokeWidth="1.6" />
      </g>
      <g transform="translate(876 474) rotate(-11)">
        <path d="M8 2H92L103 72H13Z" fill="#9e7754" opacity=".6" />
        <path d="M0 0H84L94 67H9Z" fill="#f5efda" />
        <path d="M12 10H72M13 18H65M15 27H72M16 35H49" stroke="#8d9286" strokeWidth="3" />
        <path d="M54-5v16q0 7 6 6t5-7V0" fill="none" stroke="#787f82" strokeWidth="2" />
      </g>
      <path d="M0 0H1000V600H0Z" fill="#121e39" opacity={dark ? (lit ? 0.09 : 0.26) : 0} pointerEvents="none" />
    </svg>
  );
}
