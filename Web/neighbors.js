(() => {
  "use strict";

  const art = window.LittleNeighborArt;
  if (!art) throw new Error("Load art.js before neighbors.js.");
  if (customElements.get("little-neighbor")) return;

  const ns = "http://www.w3.org/2000/svg";
  const creatures = new Set();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const kinds = Object.keys(art);
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const mix = (x, y, t) => x + (y - x) * t;
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const span = (t, a, b) => ease((t - a) / (b - a));
  const fade = (t, a, b, c, d) => span(t, a, b) * (1 - span(t, c, d));
  const rounded = x => Math.round(x * 100) / 100;
  const transform = (x, y, dx, dy, angle, sx, sy = sx) =>
    'translate(' + rounded(x + dx) + ' ' + rounded(y + dy) + ') rotate(' + rounded(angle) +
    ') scale(' + rounded(sx) + ' ' + rounded(sy) + ') translate(' + -x + ' ' + -y + ')';
  const set = (node, attr, val) => {
    if (node && node.getAttribute(attr) !== String(val)) node.setAttribute(attr, String(val));
  };
  const visible = (node, value) => set(node, "display", value ? "inline" : "none");
  const svgNode = (tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
    return node;
  };
  const lens = (x, y, theta, scale = 1) =>
    'translate(' + rounded(x) + ' ' + rounded(y) + ') rotate(' + rounded(theta) +
    ') scale(' + rounded(scale) + ')';
  const actions = {
    treat: 2430, boop: 1070, pet: 1690, turn: 1280,
    wave: 1920, sneeze: 1830, yawn: 2310, gossip: 2460
  };
  const verbs = {treat:"Feed", boop:"Boop", pet:"Pet", turn:"Turn"};
  let frame = 0;
  let pointer = null;
  let focus = null;
  let last = 0;
  let serial = 0;
  let resize;

  function invalidate() {
    for (const pet of creatures) pet.box = null;
    wake();
  }

  function onMove(e) {
    if (e.pointerType === "touch") return;
    pointer = {x:e.clientX, y:e.clientY};
    wake();
  }

  function clearPointer() {
    pointer = null;
    wake();
  }

  function tick(time) {
    frame = 0;
    const dt = clamp(time - last, 1, 64);
    last = time;
    let active = false;
    for (const pet of creatures) {
      if (!pet.inView && !pet.event) continue;
      if (pet.paint(time, dt, focus || pointer)) active = true;
    }
    if (active) wake();
  }

  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  const view = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) target.inView = isIntersecting;
    wake();
  });
  const watcher = new ResizeObserver(invalidate);

  function listen() {
    if (resize) return;
    resize = new AbortController();
    const options = {signal:resize.signal, passive:true};
    document.addEventListener("pointermove", onMove, options);
    document.documentElement.addEventListener("pointerleave", clearPointer, options);
    document.addEventListener("scroll", invalidate, {...options, capture:true});
    document.addEventListener("visibilitychange", invalidate, options);
    window.addEventListener("blur", clearPointer, options);
    window.addEventListener("resize", invalidate, options);
    reduce.addEventListener("change", invalidate, options);
  }

  function attachEffects(pet) {
    const root = pet.svg;
    const heart = "M0 11 C-23 -3 -9 -18 0 -8 C11 -20 23 -4 0 11Z";
    pet.hearts = [0,1,2].map(() => {
      const mark = svgNode("path", {d:heart, fill:"#bb5949", display:"none"});
      root.append(mark);
      return mark;
    });
    pet.crumbs = [0,1,2,3,4].map(() => {
      const crumb = svgNode("circle", {r:2.7, fill:"#c28445", stroke:"#795334", "stroke-width":1, display:"none"});
      root.append(crumb);
      return crumb;
    });
    const mouth = svgNode("g", {display:"none"});
    mouth.append(
      svgNode("ellipse", {rx:15, ry:13, fill:"#382623"}),
      svgNode("path", {d:"M-10 8 Q0 -1 10 8 C6 14 -6 14 -10 8Z", fill:"#d58076"})
    );
    pet.get("snout").append(mouth);
    pet.openMouth = mouth;
    const wave = svgNode("g", {display:"none"});
    const hand = pet.get("paw_right").cloneNode(true);
    hand.removeAttribute("id");
    hand.removeAttribute("transform");
    wave.append(hand);
    if (!["deer", "sheep", "pig"].includes(pet.kind)) {
      for (const [cx,cy,rx,ry] of [[-10,-6,3.1,4],[0,-9,3.2,4],[10,-6,3.1,4],[0,6,7.6,6.2]]) {
        wave.append(svgNode("ellipse", {cx,cy,rx,ry,fill:"#d48478",stroke:"#704634","stroke-width":1}));
      }
    }
    pet.wave = wave;
    root.append(wave);
  }

  const css = `
    :host {display:inline-block; width:11rem; vertical-align:middle; color:inherit}
    button {display:block; position:relative; border:0; padding:0; width:100%;
      font:inherit; background:transparent; cursor:pointer; color:inherit;
      touch-action:manipulation; -webkit-tap-highlight-color:transparent}
    button:focus-visible {outline:2px dashed #80513d; outline-offset:2px; border-radius:43%}
    svg {width:100%; height:auto; display:block; overflow:visible; pointer-events:none}
    :host([action="turn"]) button {cursor:grab; touch-action:pan-y}
    :host([action="turn"]) button:active {cursor:grabbing}
  `;

  class LittleNeighbor extends HTMLElement {
    static observedAttributes = ["animal", "action", "paused"];
    static lookAt(x, y) {
      focus = Number.isFinite(x) && Number.isFinite(y) ? {x,y} : null;
      wake();
    }
    static refresh() { invalidate(); }

    constructor() {
      super();
      this.attachShadow({mode:"open"});
      this.number = serial++;
      this.inView = true;
      this.x = 0;
      this.y = 0;
      this.event = null;
      this.blink = performance.now() + 900 + Math.random() * 3900;
      this.drag = null;
      this.timer = 0;
      this.button = document.createElement("button");
      this.button.type = "button";
      this.button.setAttribute("part", "button");
      const style = document.createElement("style");
      style.textContent = css;
      this.shadowRoot.append(style, this.button);
      this.button.addEventListener("click", e => {
        if (this.skipClick && e.detail) {
          this.skipClick = false;
          return;
        }
        this.react(this.action);
      });
      this.button.addEventListener("pointerdown", e => {
        this.skipClick = false;
        if (this.action !== "turn" || !e.isPrimary || e.button !== 0) return;
        this.drag = {x:e.clientX, y:e.clientY, id:e.pointerId, baseX:this.x, baseY:this.y};
        this.button.setPointerCapture(e.pointerId);
      });
      this.button.addEventListener("pointermove", e => {
        const drag = this.drag;
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!this.skipClick && Math.hypot(dx,dy) < 4) return;
        this.skipClick = true;
        this.event = null;
        const scale = 3 / Math.max(1,this.button.clientWidth);
        this.x = clamp(drag.baseX + dx * scale,-1,1);
        this.y = clamp(drag.baseY + dy * scale,-1,1);
        wake();
      });
      this.button.addEventListener("lostpointercapture", () => {
        this.drag = null;
        wake();
      });
    }

    connectedCallback() {
      this.setup();
      if (!this.svg) return;
      creatures.add(this);
      listen();
      view.observe(this);
      watcher.observe(this);
      invalidate();
    }

    disconnectedCallback() {
      creatures.delete(this);
      this.event = null;
      this.drag = null;
      clearTimeout(this.timer);
      view.unobserve(this);
      watcher.unobserve(this);
      if (!creatures.size) {
        resize?.abort();
        resize = null;
        pointer = null;
        focus = null;
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    attributeChangedCallback(name, previous, value) {
      if (previous === value || !this.isConnected) return;
      if (name === "animal") {
        this.setup();
      } else if (name === "action") {
        this.label();
      } else {
        this.event = null;
        clearTimeout(this.timer);
      }
      wake();
    }

    get action() {
      const attr = this.getAttribute("action");
      return Object.hasOwn(verbs, attr) ? attr : "treat";
    }
    get still() { return this.hasAttribute("paused") || reduce.matches; }

    label() {
      this.button.setAttribute("aria-label", verbs[this.action] + " " + this.data.name + " the " +
        this.data.species + (this.action === "treat" ? ", " + this.data.snack : ""));
    }

    setup() {
      const animal = this.getAttribute("animal");
      const id = Object.hasOwn(art, animal) ? animal : "fox";
      if (this.idKey === id) return;
      this.idKey = id;
      clearTimeout(this.timer);
      this.data = art[id];
      this.kind = id.split("_")[0];
      this.seed = kinds.indexOf(id);
      this.event = null;
      this.label();
      const xml = new DOMParser().parseFromString(this.data.svg, "image/svg+xml");
      this.svg = document.importNode(xml.documentElement, true);
      this.svg.setAttribute("aria-hidden","true");
      this.button.replaceChildren(this.svg);
      const parts = new Map();
      this.svg.querySelectorAll("[id]").forEach(node => {
        parts.set(node.id.slice(id.length + 1), node);
      });
      this.get = part => parts.get(part);
      const original = new Map();
      for (const [name, node] of parts) original.set(name, node.getAttribute("transform") || "");
      this.move = (part, matrix = "") => {
        const node = parts.get(part);
        if (node) set(node, "transform", (matrix + " " + original.get(part)).trim());
      };
      this.mark = this.get("coat_markings");
      const head = this.get("head");
      head.insertBefore(this.mark, this.get("ear_left"));
      const earsBehind = ["bear","koala","otter","panda"].includes(this.kind);
      if (earsBehind) {
        head.insertBefore(this.get("ear_left"), this.get("head_shape"));
        head.insertBefore(this.get("ear_right"), this.get("head_shape"));
      }
      const clip = svgNode("clipPath", {id:"coatBoundary"});
      clip.append(this.get("head_shape").querySelector("path").cloneNode());
      const masked = svgNode("g", {"clip-path":"url(#coatBoundary)"});
      this.mark.before(clip,masked);
      masked.append(this.mark, this.get("blush"));
      this.spot = {pig:62,raccoon:77,dog:67,sheep:69,fox:62,panda:81,
        rabbit:50,bear:86,cat:73,koala:93,otter:87,deer:56}[this.kind];
      this.rigidMark = ["pig","koala","rabbit","sheep","bear"].includes(this.kind);
      this.noseDepth = {koala:1,panda:6,bear:8,dog:7,deer:7,pig:9}[this.kind] ?? 12;
      this.earReach = {pig:2, rabbit:2, koala:0, deer:3, sheep:2, dog:12}[this.kind] ?? 6;
      this.earAnchor = {pig:122, raccoon:136, dog:124, sheep:145, fox:145, panda:128,
        rabbit:142, bear:131, cat:148, koala:136, otter:145, deer:138}[this.kind];
      attachEffects(this);
      this.shape = {
        rabbit:[36,23,246], deer:[31,20,244], fox:[38,20,241], dog:[36,18,248],
        pig:[45,19,264], otter:[44,18,245], koala:[39,19,253], bear:[39,18,244],
        raccoon:[42,21,243], sheep:[35,18,248], cat:[40,20,243], panda:[39,20,251]
      }[this.kind];
      this.x = this.y = 0;
      this.box = null;
      wake();
    }

    react(action = this.action, delay = 0) {
      if (!this.isConnected || !Object.hasOwn(actions, action)) return;
      clearTimeout(this.timer);
      this.event = {action, start:performance.now() + (this.still ? 0 : Math.max(0, delay))};
      if (this.still) {
        this.timer = setTimeout(() => { this.event = null; wake(); }, 1850);
      }
      this.dispatchEvent(new CustomEvent("reaction", {
        bubbles:true, composed:true, detail:{animal:this.idKey, action}
      }));
      wake();
    }

    paint(now, dt, target) {
      const still = this.still;
      const seed = this.seed;
      const time = now / 1000;
      let action = this.event?.action;
      let t = 0;
      if (this.event) {
        if (still) t = ({turn:.28, wave:.25, boop:.23, sneeze:.55, treat:.44})[action] || .46;
        else t = (now - this.event.start) / actions[action];
        if (t >= 1) {
          this.event = null;
          action = null;
          t = 0;
        } else if (t < 0) {
          action = null;
          t = 0;
        }
      }
      const mood = fade(t,0,.17,.74,1);
      const eating = action === "treat";
      const pet = action === "pet";
      const boop = action === "boop";
      const yawn = action === "yawn";
      const wave = action === "wave";
      const sneeze = action === "sneeze";
      const turn = action === "turn";
      const talk = action === "gossip";
      const bite = eating ? fade(t,.32,.43,.68,.81) : 0;
      const sniff = sneeze ? fade(t,.06,.35,.41,.52) : 0;
      const achoo = sneeze ? fade(t,.41,.52,.56,.76) : 0;
      const bounce = boop ? Math.sin(16 * t) * Math.exp(-4 * t) : 0;
      const wobble = Math.sin(t * Math.PI * 7.6);
      const chew = bite * Math.sin(t * Math.PI * 22);
      const breathe = still ? 0 : Math.sin(time * 1.66 + seed * 2.31);
      const phase = seed * 4.68 + (still ? 0 : time * .51);
      const idleX = [.61,.5,-.13,-.5,-.62,-.42,.34,.24,.13,-.28,-.42,-.57,.59,.56,.26,.44,.22,-.32][seed] || 0;
      let aimX = still ? this.x : idleX + Math.sin(phase) * .14;
      let aimY = still ? this.y : Math.cos(phase * 1.21) * .24;
      if (target && !still) {
        this.box ||= this.button.getBoundingClientRect();
        const {left, top, width, height} = this.box;
        const dx = target.x - left - width * .5;
        const dy = target.y - top - height * .58;
        aimX = Math.tanh(dx / (width * 1.52 + 28));
        aimY = Math.tanh(dy / (height * 1.32 + 38));
      }
      if (action) {
        let lookX = 0, lookY = 0;
        if (eating) {
          lookX = (seed % 2 ? 1 : -1) * (1 - span(t,.08,.33)) * .68;
          lookY = .3 - .7 * span(t,.57,.76);
        } else if (pet || yawn) {
          lookY = -.8;
          lookX = pet ? .21 * Math.sin(t * 10) : .04;
        } else if (wave) {
          lookX = -.25;
        } else if (sneeze) {
          lookY = -sniff + achoo;
        } else if (turn) {
          lookX = Math.sin(t * Math.PI * 2);
          lookY = -.44 * Math.sin(t * Math.PI);
        } else if (talk) {
          lookX = this.number % 2 ? -1 : 1;
          lookY = .18 * Math.cos(t * 25 + seed);
        }
        aimX = mix(aimX, lookX, mood);
        aimY = mix(aimY, lookY, mood);
      }
      if (!this.drag) {
        const follow = still ? 1 : 1 - Math.exp(-dt / (action ? 61 : 119));
        this.x = mix(this.x, aimX, follow);
        this.y = mix(this.y, aimY, follow);
      }
      const x = this.x, y = this.y, angle = Math.abs(x);
      const tilt = -x * 4.8 + (pet ? 8 * wobble * mood : wave ? -8 * mood : turn ? 11 * x : 0) + bounce * 12;
      const dip = 1.8 * breathe + (pet ? -6 * mood : 0) + 3 * chew - 6 * bounce - 8 * sniff + 12 * achoo;
      const squash = .022 * chew - .09 * achoo + .065 * sniff - .12 * bounce;
      this.move("head", transform(160,236,x * 7,dip,tilt,1 - .04 * angle - squash * .53,1 + squash));
      const [across, vertical, jaw] = this.shape;
      const sx = 1 - angle ** 1.8 * .275;
      const sy = 1 - Math.abs(y) * .108;
      const dx = x * across * (1 - .08 * Math.abs(y));
      const dy = y * vertical * (1 - .17 * angle) - 5 * sniff + 2 * achoo;
      const looking = transform(160,200,dx,dy,-1.9 * x * y,sx,sy);
      this.move("face", looking);
      this.move("blush", looking);
      this.move("coat_markings", this.rigidMark ? "" :
        this.kind === "cat" ? transform(160,200,dx * .64,dy * .65,0,sx,sy) : looking);
      this.move("snout", transform(160,230,x * this.noseDepth,y * 2 + 1.4 * chew,0,1 + .09 * angle,1));
      this.move("nose", transform(160,224,x * (this.kind === "koala" ? 0 : 3),.62 * chew,0,1 + .35 * bounce));
      const twitch = 2.2 * Math.sin(time * 4 + seed * 9) * Math.pow(Math.max(0,Math.sin(time * 1.13 + seed * 6)),24);
      const earMotion = still ? 0 : twitch + 4 * bounce + 3.6 * chew + 4.3 * achoo;
      const shut = (eating && t > .3 && t < .75) || ((pet || yawn) && mood > .38) ||
        (sneeze && t > .4 && t < .7) || (boop && t < .27 && t > .08);
      const blink = !still && now > this.blink;
      if (now > this.blink + 128) this.blink = now + 2400 + Math.random() * 4850;
      for (const [side,dir] of [["left",-1],["right",1]]) {
        const far = Math.max(0,x * dir);
        const near = Math.max(0,-dir * x);
        const sideShift = far * this.earReach - near * (this.kind === "koala" ? 7 : 12);
        const rise = this.kind === "pig" ? 7 * far + 5 : (this.kind === "cat" ? -5 : 0);
        this.move("ear_" + side, transform(160 + this.spot * dir,this.earAnchor,
          dir * sideShift, rise + Math.min(0, -5*y),dir * (earMotion + 3*y) + x*4,
          1 - (this.kind === "dog" ? .5 : .26) * far,1 - .09 * far));
        visible(this.get("eye_" + side), !(shut || blink));
        visible(this.get("lid_" + side), shut || blink);
        this.move("pupil_" + side, lens(2.75 * x + dir * .29,2.05 * y,0));
        this.move("brow_" + side, lens(0,(shut ? 3 : -3.4 * mood) + Math.max(0,-y) * 8,0));
      }
      const mouth = yawn ? mood : sneeze ? (sniff * .44 + achoo) :
        talk ? mood * (.58 + .41 * Math.sin(39 * t + seed)) :
        eating ? .53 * bite * (.55 + .45 * Math.cos(t * 67)) : 0;
      visible(this.get("smile"), mouth < .2);
      visible(this.openMouth, mouth >= .2);
      if (mouth >= .2) set(this.openMouth, "transform", transform(0,0,160,jaw + 3,0,.67 + mouth * .35,mouth));
      visible(this.wave,wave);
      if (wave) set(this.wave,"transform",lens(247 + mood * (18 + wobble * 12), 285 - 70 * mood,18 + wobble * 27,mood * 1.12));
      this.feed(eating, t, seed, chew);
      const hearts = eating ? .57 : pet ? .11 : boop ? .07 : 1;
      this.hearts.forEach((mark, i) => {
        const progress = (t - hearts - i * .066) / (eating ? .30 : .51);
        const show = progress > 0 && progress < 1;
        visible(mark,show);
        if (show) {
          const high = this.kind === "rabbit" ? 107 : 99;
          const size = (.79 - .12 * i) * fade(progress,0,.21,.65,1);
          set(mark,"transform",lens(164 + [0,22,-20][i] + Math.sin(progress*4)*7,high - progress*55,i*17-15,size));
        }
      });
      return !still;
    }

    feed(show, t, seed, chew) {
      visible(this.get("holding"),show);
      this.crumbs.forEach((crumb, i) => {
        const p = (t - .43 - .038 * i) * 4;
        const fly = show && p > 0 && p < 1;
        visible(crumb,fly);
        if (fly) {
          const dir = i % 2 ? -1 : 1;
          set(crumb,"transform",lens(160 + dir * (9 + p * (38 + i * 8)),250 - Math.sin(p * Math.PI) * 20 + 48 * p * p,0,1 - p));
        }
      });
      if (!show) return;
      const caught = span(t,0,.27);
      const size = (.34 + .66 * caught) * (1 - span(t,.42,.68));
      const away = (seed % 2 ? 1 : -1) * (1 - caught);
      this.move("treat", transform(160,276,away * 116,
        (1 - caught) * -83 - 59 * Math.sin(caught * Math.PI) - 27 * span(t,.3,.61) + 2 * chew,
        away * 146 + 8 * chew, size));
      const lift = fade(t,.06,.27,.65,.85);
      for (const [side,dir] of [["left",-1],["right",1]]) {
        this.move("paw_" + side,transform(160 + dir * 44,287,(1 - lift) * 21 * dir - dir * 7 * span(t,.33,.58),23 * (1-lift) + 5 * chew,dir * (17 - lift * 17),lift));
      }
    }
  }

  customElements.define("little-neighbor", LittleNeighbor);
})();
