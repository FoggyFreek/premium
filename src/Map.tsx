import { useEffect, useMemo, useRef, useState } from "react";
import { Application, extend, useTick } from "@pixi/react";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import {
  Layers,
  ChevronDown,
  Plus,
  Minus,
  Scan,
  Building2,
  MapPin,
  LockKeyhole,
  Check,
  X,
  ArrowRight,
} from "lucide-react";
import { printAtlas, cities, provinces } from "./atlas";
import { useGame, game, dispatch, city, money, go } from "./store";
import { world, random } from "./engine/model";
extend({ Container, Graphics, Sprite });
const layers = [
  "Population density",
  "Flood & storm risk",
  "Theft hotspots",
  "Competitor share",
  "Fraud signals",
];
const unlock = [0, 0, 0, 1, 3];
let atlas: Texture;
function overlays(enabled: boolean[]) {
  const sheet = document.createElement("canvas");
  sheet.width = 2400;
  sheet.height = 1600;
  const c = sheet.getContext("2d")!;
  const gen = { rng: 12345 },
    r = () => random(gen);
  c.scale(2, 2);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.clip(provinces[i]);
    if (enabled[1] && (i === 2 || i === 3)) {
      c.strokeStyle = "#19487299";
      c.lineWidth = 2;
      for (let j = 0; j < 1250; j += 8) {
        c.beginPath();
        c.moveTo(j, 0);
        c.lineTo(j - 650, 800);
        c.stroke();
      }
    }
    const [x, y] = cities[i];
    if (enabled[2] || enabled[4]) {
      const grad = c.createRadialGradient(
        x,
        y,
        5,
        x,
        y,
        (enabled[4] && i === 1) || (enabled[2] && i === 0) ? 215 : 85,
      );
      grad.addColorStop(0, "#be291be0");
      grad.addColorStop(1, "#c52c1300");
      c.fillStyle = grad;
      c.fillRect(0, 0, 1200, 800);
    }
    if (enabled[0] || enabled[3] || enabled[4]) {
      for (const a of game.agents) {
        if (a.area !== i) continue;
        const radius = (a.urban ? 130 : 285) * Math.sqrt(r()),
          angle = r() * Math.PI * 2;
        const ax = x + Math.sin(angle) * radius,
          ay = y + Math.cos(angle) * radius * 0.75;
        if (enabled[4] && a.frauds) {
          c.fillStyle = "#9b1424";
          c.fillRect(ax, ay, 6, 6);
        } else if (enabled[3] && a.owner >= 0) {
          c.fillStyle = ["#ffffff", "#6d287f", "#006a65"][a.owner];
          c.fillRect(ax, ay, 3, 3);
        } else if (enabled[0]) {
          c.fillStyle = "#1b2b47ac";
          c.fillRect(ax, ay, 1.8, 1.8);
        }
      }
    }
    c.restore();
  }
  return Texture.from(sheet);
}
function inkCity(i: number) {
  const s = document.createElement("canvas");
  s.width = 420;
  s.height = 240;
  const c = s.getContext("2d")!;
  c.scale(3, 3);
  const gen = { rng: 123875 + i * 342 },
    r = () => random(gen);
  const ink = "#393225";
  for (let row = 0; row < 3; row++) {
    for (let x = 14 + row * 6; x < 125 - row * 6;) {
      const w = 5 + r() * 9,
        y = 56 + row * 6,
        h = 5 + r() * 12 + (row === 0 && x > 32 && x < 94 ? 10 : 0);
      c.fillStyle = "#f0daae";
      c.strokeStyle = ink;
      c.lineWidth = 0.85;
      c.fillRect(x, y - h, w, h);
      c.strokeRect(x, y - h, w, h);
      c.fillStyle = "#635240";
      c.fillRect(x + w * 0.6, y - h, w * 0.4, h);
      c.beginPath();
      c.moveTo(x - 1, y - h);
      c.lineTo(x + w * 0.45, y - h - 5);
      c.lineTo(x + w + 1, y - h);
      c.closePath();
      c.fill();
      c.stroke();
      for (let a = 2; a < h - 2; a += 4) c.fillRect(x + 2, y - h + a, 1.3, 2);
      x += w;
    }
    if (row === 0) {
      const box = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = "#f8eaca";
        c.fillRect(x, y, w, h);
        c.strokeRect(x, y, w, h);
        c.fillStyle = ink;
        for (let l = x + 2; l < x + w - 1; l += 3)
          c.fillRect(l, y + 2, 1.3, h - 4);
      };
      if (i === 0) {
        box(47, 32, 46, 16);
        box(56, 24, 28, 8);
        c.beginPath();
        c.arc(70, 24, 12, Math.PI, 0);
        c.fill();
        box(68, 6, 4, 6);
        c.fillRect(69, 1, 1, 6);
      } else if (i === 1) {
        box(47, 13, 6, 35);
        box(57, 20, 6, 29);
        box(83, 8, 7, 41);
        for (let a = 0; a < 15; a++) {
          c.fillStyle = "#433c3460";
          c.beginPath();
          c.arc(88 + a * 1.7, 6 - a * 0.24, 1 + r() * 2, 0, 7);
          c.fill();
        }
      } else {
        box(65, 19, 10, 31);
        c.beginPath();
        c.moveTo(63, 20);
        c.lineTo(70, 0);
        c.lineTo(77, 20);
        c.fill();
        if (i === 3) {
          box(61, 14, 18, 6);
          c.fillRect(65, 32, 10, 6);
        } else {
          box(83, 26, 8, 22);
          c.beginPath();
          c.moveTo(82, 26);
          c.lineTo(87, 9);
          c.lineTo(92, 26);
          c.fill();
        }
      }
    }
  }
  return Texture.from(s);
}
type View = { x: number; y: number; sx: number; sy: number };
function Terrain({
  view,
  enabled,
  day,
}: {
  view: View;
  enabled: boolean[];
  day: number;
}) {
  const fx = useRef<Graphics>(null),
    time = useRef(0);
  const icons = useMemo(() => cities.map((_, i) => inkCity(i)), []);
  atlas ??= Texture.from(printAtlas());
  const stamp = enabled[3] || enabled[4] ? Math.floor(day / 5) : 0;
  const overlay = useMemo(
    () => (enabled.some(Boolean) ? overlays(enabled) : null),
    [enabled, stamp],
  );
  useEffect(
    () => () => {
      overlay?.destroy(true);
    },
    [overlay],
  );
  useEffect(() => () => icons.forEach((t) => t.destroy(true)), [icons]);
  useTick((t) => {
    const f = fx.current;
    if (!f) return;
    time.current += t.deltaMS / 1000;
    const now = time.current;
    f.clear();
    cities.forEach(([x, y], i) => {
      if (
        game.office < 0 ||
        game.queue.some((q) => q.area === i && game.day - q.day < 2)
      ) {
        const a = (now * 0.6 + i * 0.08) % 1;
        f.circle(x, y, 15 + a * 19).stroke({
          width: 3,
          color: game.office < 0 ? 0xffe6a1 : 0xbf301e,
          alpha: 1 - a,
        });
      }
    });
    for (const e of game.active) {
      const [x, y] = cities[e.area];
      if (e.kind === "storm") {
        for (let i = 0; i < 5; i++) {
          const px = x - 145 + ((i * 60 + now * 11) % 300),
            py = y - 100 + Math.cos(i + now) * 18;
          f.circle(px, py, 22)
            .circle(px + 21, py - 11, 23)
            .circle(px + 42, py, 19)
            .fill({ color: 0x45596b, alpha: 0.6 });
          for (let j = 0; j < 7; j++) {
            const by = py + 20 + ((now * 74 + j * 9) % 33);
            f.moveTo(px + j * 6, by)
              .lineTo(px + j * 6 - 4, by + 10)
              .stroke({ color: 0x2a608b, width: 2 });
          }
          f.ellipse(
            x + 45 * i - 100,
            y + 48,
            47,
            18 + 5 * Math.sin(now + i),
          ).fill({ color: 0x3287bc, alpha: 0.37 });
        }
      } else
        f.circle(x, y, 68 + Math.sin(now) * 12).stroke({
          width: 5,
          color: 0xbb4127,
          alpha: 0.6,
        });
    }
  });
  return (
    <pixiContainer x={view.x} y={view.y} scale={{ x: view.sx, y: view.sy }}>
      <pixiSprite
        texture={atlas}
        x={-200}
        y={-150}
        width={1600}
        height={1100}
      />
      {overlay && <pixiSprite texture={overlay} width={1200} height={800} />}
      {cities.map(([x, y], i) => (
        <pixiSprite
          key={i}
          texture={icons[i]}
          x={x - 70}
          y={y - 65}
          width={140}
          height={80}
        />
      ))}
      <pixiGraphics ref={fx} draw={() => {}} />
    </pixiContainer>
  );
}
export function Country() {
  const g = useGame(),
    el = useRef<HTMLDivElement>(null);
  const [size, resize] = useState([1200, 800]),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState([0, 0]);
  const [enabled, setEnabled] = useState(layers.map(() => false)),
    [open, setOpen] = useState(false),
    [selected, select] = useState(-1);
  const drag = useRef<number[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(el.current!);
    Promise.all(
      ['20px "Special Elite"', '24px "IM Fell English SC"'].map((f) =>
        document.fonts.load(f),
      ),
    ).then(() => setReady(true));
    return () => obs.disconnect();
  }, []);
  const [w, h] = size,
    sx = (w / 1200) * zoom,
    sy = (h / 800) * zoom;
  const view = {
    sx,
    sy,
    x: (w * (1 - zoom)) / 2 + pan[0],
    y: (h * (1 - zoom)) / 2 + pan[1],
  };
  function focus(z: number, x = w / 2, y = h / 2) {
    z = Math.max(1, Math.min(3, z));
    const offset = [x - w / 2, y - h / 2];
    move(
      offset.map((a, i) => a + ((pan[i] - a) * z) / zoom),
      z,
    );
    setZoom(z);
  }
  function move(pos: number[], z = zoom) {
    setPan(
      pos.map((v, i) =>
        Math.min(
          (size[i] * (z - 1)) / 2,
          Math.max((-size[i] * (z - 1)) / 2, v),
        ),
      ),
    );
  }
  const info = world.cities[selected];
  return (
    <div
      className="atlas"
      ref={el}
      onWheel={(e) => {
        const rect = el.current!.getBoundingClientRect();
        focus(
          zoom * (e.deltaY < 0 ? 1.14 : 0.88),
          e.clientX - rect.x,
          e.clientY - rect.y,
        );
      }}
    >
      <div
        className="terrain"
        onPointerDown={(e) => {
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]];
          e.currentTarget.setPointerCapture(e.pointerId);
          setOpen(false);
        }}
        onPointerMove={(e) => {
          const [x, y] = drag.current;
          if (x !== undefined) move([e.clientX - x, e.clientY - y]);
        }}
        onLostPointerCapture={() => (drag.current = [])}
      >
        {ready && (
          <Application
            resizeTo={el}
            resolution={Math.min(devicePixelRatio, 2)}
            autoDensity
            antialias
            background={0xe6dcc3}
          >
            <Terrain view={view} enabled={enabled} day={g.day} />
          </Application>
        )}
      </div>
      <div className="cartouche">
        <small>REPUBLIC OF</small>
        <strong>VALDORIA</strong>
        <span>✦ &nbsp; National atlas &nbsp; ✦</span>
      </div>
      {cities.map(([x, y], i) => (
        <button
          key={i}
          className={
            "city " +
            (g.office === i ? "hq " : "") +
            (selected === i ? "chosen" : "")
          }
          style={{ left: view.x + x * sx, top: view.y + y * sy }}
          onClick={() => {
            select(i);
            setOpen(false);
          }}
        >
          <i>{g.office === i ? <Building2 size={16} /> : i === 0 ? "★" : ""}</i>
          <span>{city(i)}</span>
        </button>
      ))}
      <div className="layers">
        <button onClick={() => setOpen(!open)} className="dark">
          <Layers size={17} />
          Map layers {enabled.filter(Boolean).length || ""}
          <ChevronDown size={16} />
        </button>
        {open && (
          <div>
            {layers.map((l, i) => (
              <button
                key={l}
                disabled={g.teams[3].count < unlock[i]}
                onClick={() =>
                  setEnabled(enabled.map((a, j) => (j === i ? !a : a)))
                }
              >
                {g.teams[3].count < unlock[i] ? (
                  <LockKeyhole size={15} />
                ) : (
                  <i>{enabled[i] && <Check size={14} />}</i>
                )}
                {l}{" "}
                {g.teams[3].count < unlock[i] && (
                  <small>
                    · {unlock[i]} {unlock[i] === 1 ? "analyst" : "analysts"}
                  </small>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="zoom">
        <button title="Zoom in" onClick={() => focus(zoom + 0.25)}>
          <Plus />
        </button>
        <button title="Zoom out" onClick={() => focus(zoom - 0.25)}>
          <Minus />
        </button>
        <button title="Fit country" onClick={() => focus(1)}>
          <Scan />
        </button>
      </div>
      <div className="legend">
        <div>
          <b>★</b> National capital
        </div>
        <div>
          <b>●</b> Provincial city
        </div>
        <div>
          <b>┄</b> Province border
        </div>
        {enabled[3] && (
          <div>
            Violet Veritas
            <br />
            Teal Harbour
          </div>
        )}
        <div className="scale">
          0 <span /> 100 km
        </div>
      </div>
      {selected < 0 && g.office === -1 && (
        <div className="prompt">
          <div className="emblem">
            <Building2 size={26} />
          </div>
          <div>
            <h2>Establish your headquarters</h2>
            <p>Select a city on the map to open your first office.</p>
          </div>
        </div>
      )}
      {selected < 0 && g.office >= 0 && !g.products.some(Boolean) && (
        <button className="prompt" onClick={() => go(1)}>
          <div className="emblem">
            <Building2 />
          </div>
          <div>
            <h2>Launch your first product</h2>
            <p>Set cover and pricing to start attracting customers.</p>
          </div>
          <ArrowRight />
        </button>
      )}
      {info && (
        <div className="prompt profile">
          <div>
            <button className="close" onClick={() => select(-1)}>
              <X />
            </button>
            <h2>
              <MapPin size={20} /> {info.label}{" "}
              {selected === g.office ? "· HQ" : ""}
            </h2>
            <p>{info.info}</p>
            <section>
              <span>
                Population{" "}
                <strong>
                  {((info.share * g.p.population) / 1e6).toFixed(2)}M
                </strong>
              </span>
              <span>
                Talent <strong>{info.talent} / 5</strong>
              </span>
              <span>
                Annual rent{" "}
                <strong>{money(g.p["office" + selected] * g.p.rent)}</strong>
              </span>
            </section>
            {g.office === -1 ? (
              <button
                className="primary"
                disabled={g.cash < g.p["office" + selected]}
                onClick={() => {
                  dispatch({ kind: "office", city: selected });
                  select(-1);
                }}
              >
                Open office · {money(g.p["office" + selected])}
                <ArrowRight size={17} />
              </button>
            ) : (
              <p>
                {g.book
                  .filter((i) => g.agents[i].area === selected)
                  .reduce((s, i) => s + g.agents[i].count, 0)}{" "}
                policies in force
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
