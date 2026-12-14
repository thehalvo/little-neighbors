(() => {
  "use strict";
  const grid = document.querySelector("#cast");
  const status = document.querySelector("#status");
  const pause = document.querySelector("#pause");
  const butterfly = document.querySelector("#butterfly");
  const art = window.LittleNeighborArt;
  const Neighbor = customElements.get("little-neighbor");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const animals = [];
  const hints = {
    treat:"Pick a friend to give them their favorite snack.",
    boop:"Tap a little nose.",
    pet:"Pick a friend for a scratch behind the ears.",
    turn:"Drag to turn a head, or tap for a double take."
  };
  const bites = {
    pig:"saved the peach pit for planting.",
    raccoon:"would like to know who has the rest of the cookies.",
    dog:"heard the biscuit tin from three rooms away.",
    sheep:"found the sweetest clover in the meadow.",
    fox:"has a very purple tongue now.",
    panda:"likes the crunchy end of the bamboo.",
    rabbit:"insists the carrot tops are the best part.",
    bear:"will return the jar when it’s empty.",
    cat:"caught a little blue fish.",
    koala:"picked the youngest eucalyptus leaves.",
    otter:"has a favorite stone for opening scallops.",
    deer:"has a soft spot for crisp apples."
  };
  const messages = {
    wave:"Eighteen little hellos.",
    sneeze:"Someone has been rolling in the pollen.",
    yawn:"One yawn is all it takes.",
    gossip:"The rumor is there’s a second helping.",
    treat:"Everyone gets their favorite snack.",
    butterfly:"A visitor from the meadow.",
    shuffle:"Same friends, new seats."
  };
  let mode = "treat";
  let paused = false;
  let collective = false;
  let flight = 0;
  let landed = 0;
  let reset = 0;
  let picked = null;

  function say(text) {
    clearTimeout(reset);
    status.textContent = text;
    reset = setTimeout(() => {status.textContent = hints[mode];},4400);
  }

  function pick(event) {
    if (collective) return;
    const {animal, action} = event.detail;
    const name = art[animal].name;
    const reply = {
      treat:bites[animal.split("_")[0]],
      boop:"wasn’t expecting that.",
      pet:"would like you to keep doing that.",
      turn:"is keeping an eye on you."
    }[action];
    if (!reply) return;
    say(name + " " + reply);
    picked?.classList.remove("is-picked");
    picked = event.target.closest("figure");
    picked.classList.add("is-picked");
  }

  for (const [key, info] of Object.entries(art)) {
    const figure = document.createElement("figure");
    const animal = document.createElement("little-neighbor");
    const caption = document.createElement("figcaption");
    caption.textContent = info.name;
    animal.setAttribute("animal",key);
    animal.setAttribute("action",mode);
    figure.append(animal,caption);
    animals.push(animal);
    grid.append(figure);
  }
  grid.addEventListener("reaction",pick);
  document.querySelector("#modes").addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    mode = button.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed",b === button));
    animals.forEach(friend => friend.setAttribute("action",mode));
    say(hints[mode]);
  });

  function endFlight() {
    cancelAnimationFrame(flight);
    clearTimeout(landed);
    butterfly.setAttribute("hidden","");
    Neighbor.lookAt(null);
  }

  function visit() {
    endFlight();
    const started = performance.now();
    const staticPose = paused || reduced.matches;
    butterfly.removeAttribute("hidden");
    const wings = butterfly.querySelector(".wings");
    function glide(now) {
      const t = staticPose ? .53 : (now - started) / 8100;
      const bounds = grid.getBoundingClientRect();
      const top = Math.max(0,bounds.top);
      const bottom = Math.min(innerHeight,bounds.bottom);
      const x = innerWidth * (1.14 * t - .07 + .07 * Math.sin(5 * Math.PI * t));
      const y = top + (bottom-top) * (.43 + .26*Math.sin(t*5*Math.PI) + .054*Math.sin(71*t));
      const angle = 17 * Math.sin(t*20);
      butterfly.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + angle + 'deg)';
      const width = staticPose ? 1 : .16 + .84 * Math.abs(Math.cos((now-started)/82));
      wings.setAttribute("transform","translate(35 0) scale(" + width + " 1) translate(-35 0)");
      Neighbor.lookAt(x,y);
      if (staticPose) landed = setTimeout(endFlight,2400);
      else if (t >= 1) endFlight();
      else flight = requestAnimationFrame(glide);
    }
    glide(started);
  }

  function groupAction(action) {
    endFlight();
    picked?.classList.remove("is-picked");
    say(messages[action]);
    if (action === "butterfly") return visit();
    if (action === "shuffle") {
      const keys = animals.map(friend => friend.getAttribute("animal"));
      for (let i=keys.length-1;i>0;i--) {
        const target = Math.floor(Math.random() * (i+1));
        [keys[i],keys[target]] = [keys[target],keys[i]];
      }
      animals.forEach((friend,i) => {
        friend.setAttribute("animal",keys[i]);
        friend.nextElementSibling.textContent = art[keys[i]].name;
      });
      return;
    }
    collective = true;
    try {
      animals.forEach((friend,i) => {
        const delay = action === "gossip" ? i%2*370 :
          (action === "sneeze" || action === "yawn") ? i*110 : i*47;
        friend.react(action,delay);
      });
    } finally { collective = false; }
  }

  document.querySelector("#events").addEventListener("click",e => {
    const button = e.target.closest("button");
    if (button) groupAction(button.dataset.event);
  });
  document.querySelector("#feed").addEventListener("click",() => groupAction("treat"));

  function motion() {
    endFlight();
    pause.hidden = reduced.matches;
    pause.setAttribute("aria-pressed",String(paused));
    pause.setAttribute("aria-label", paused ? "Resume motion" : "Pause motion");
    pause.title = paused ? "Resume motion" : "Pause motion";
    animals.forEach(pet => pet.toggleAttribute("paused",paused));
  }
  pause.addEventListener("click",() => {
    paused = !paused;
    motion();
    say(paused ? "Motion paused. You can still pick a friend." : hints[mode]);
  });
  reduced.addEventListener("change",motion);
  motion();
})();
