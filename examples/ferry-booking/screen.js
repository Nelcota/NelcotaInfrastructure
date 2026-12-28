import {
  canBoard,
  checkName,
  checkPhone,
  checkPlate,
  countFreeSlots,
  DEPARTURES,
  findSpot,
  formatCents,
  limitPeople,
  MIN_PEOPLE,
  PERSON_PRICE_CENTS,
  totalCents,
  VEHICLES,
} from "./booking-rules";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const LANE_TOP = [30, 92, 154];
const LANE_HEIGHT = 50;
const FIRST_SLOT_LEFT = 100;
const SLOT_WIDTH = 95;
const SLOT_GAP = 11;
const WALKWAY_Y = 229;
const SIMULATED_DELAY_MS = 900;

const byId = (id) => document.getElementById(id);
const form = byId("booking");
const choice = { vehicleId: "car", departureId: "0830", peopleCount: 1 };

const FIELD_CHECKS = {
  "full-name": checkName,
  phone: checkPhone,
  plate: checkPlate,
};

function selectedVehicle() {
  return VEHICLES[choice.vehicleId];
}

function selectedDeparture() {
  return DEPARTURES.find((departure) => departure.id === choice.departureId);
}

function plural(count, one, many) {
  if (count === 1) {
    return `1 ${one}`;
  }

  return `${count} ${many}`;
}

// Ferry drawing

function addShape(parent, tag, attributes) {
  const shape = document.createElementNS(SVG_NAMESPACE, tag);

  for (const [name, value] of Object.entries(attributes)) {
    shape.setAttribute(name, value);
  }

  parent.append(shape);
}

function addVehicle(deck, spot, slots, height, owner) {
  const left = FIRST_SLOT_LEFT + spot.slotIndex * SLOT_WIDTH;
  const width = slots * SLOT_WIDTH - SLOT_GAP;
  const top = LANE_TOP[spot.laneIndex] + (LANE_HEIGHT - height) / 2;
  const glassTop = top + height * 0.18;
  const glassHeight = height * 0.64;

  addShape(deck, "rect", { x: left, y: top, width, height, rx: 11, class: owner });
  addShape(deck, "rect", {
    x: left + 20,
    y: glassTop,
    width: 10,
    height: glassHeight,
    rx: 3,
    class: `${owner}-glass`,
  });

  if (slots === 1) {
    addShape(deck, "rect", {
      x: left + width - 20,
      y: glassTop,
      width: 7,
      height: glassHeight,
      rx: 3,
      class: `${owner}-glass`,
    });
  }
}

function drawDeck() {
  const deck = byId("deck");
  const departure = selectedDeparture();
  const vehicle = selectedVehicle();

  deck.replaceChildren();
  addShape(deck, "path", { d: "M70 4H890L956 60V208L890 264H70L4 208V60Z", class: "hull" });
  addShape(deck, "path", { d: "M74 16H886L944 66V202L886 252H74L16 202V66Z", class: "floor" });
  addShape(deck, "path", {
    d: "M58 70L36 134L58 198M78 70L56 134L78 198M88 214H872",
    class: "marking",
  });

  departure.lanes.forEach((lane, laneIndex) => {
    [...lane].forEach((slot, slotIndex) => {
      if (slot === "x") {
        addVehicle(deck, { laneIndex, slotIndex }, 1, 44, "taken");
        return;
      }

      const left = FIRST_SLOT_LEFT + slotIndex * SLOT_WIDTH;
      addShape(deck, "rect", {
        x: left,
        y: LANE_TOP[laneIndex] + 3,
        width: SLOT_WIDTH - SLOT_GAP,
        height: 44,
        rx: 9,
        class: "free-slot",
      });
    });
  });

  if (vehicle.slots === 0) {
    for (let person = 0; person < choice.peopleCount; person += 1) {
      addShape(deck, "circle", { cx: 120 + person * 40, cy: WALKWAY_Y + 4, r: 11, class: "yours" });
    }

    return;
  }

  const spot = findSpot(departure.lanes, vehicle.slots);

  if (spot === null) {
    return;
  }

  const heights = { motorcycle: 20, car: 44, truck: 48 };
  addVehicle(deck, spot, vehicle.slots, heights[choice.vehicleId], "yours");
}

function deckCaption() {
  const departure = selectedDeparture();
  const vehicle = selectedVehicle();

  if (vehicle.slots === 0) {
    return `Saída das ${departure.time}. Quem vai a pé fica no corredor lateral, em vermelho no desenho.`;
  }

  const spot = findSpot(departure.lanes, vehicle.slots);

  if (spot === null) {
    return `Saída das ${departure.time}. Não há espaço para ${vehicle.name.toLowerCase()} nesta balsa.`;
  }

  const free = plural(countFreeSlots(departure.lanes), "vaga livre", "vagas livres");
  return `Saída das ${departure.time}, com ${free}. O seu lugar é o vermelho, na fila ${spot.laneIndex + 1}.`;
}

// Choices

function createChoice(group, value, name) {
  const row = document.createElement("label");
  const input = document.createElement("input");
  const title = document.createElement("span");
  const note = document.createElement("span");

  row.className = "choice";
  title.className = "choice-name";
  note.className = "choice-note";
  input.type = "radio";
  input.name = group;
  input.value = value;
  title.textContent = name;
  row.append(input, title, note);

  return row;
}

function departureNote(departure, vehicle) {
  const free = countFreeSlots(departure.lanes);

  if (canBoard(departure, vehicle)) {
    if (vehicle.slots === 0) {
      return "Tem lugar";
    }

    return plural(free, "vaga", "vagas");
  }

  if (free === 0) {
    return "Lotada";
  }

  return `Não cabe ${vehicle.name.toLowerCase()}`;
}

function createChoices() {
  for (const [id, vehicle] of Object.entries(VEHICLES)) {
    const row = createChoice("vehicle", id, vehicle.name);
    row.querySelector(".choice-note").textContent =
      vehicle.priceCents === 0 ? "Só a passagem" : formatCents(vehicle.priceCents);
    row.querySelector("input").checked = id === choice.vehicleId;
    byId("vehicles").append(row);
  }

  for (const departure of DEPARTURES) {
    const row = createChoice("departure", departure.id, departure.time);
    row.querySelector("input").checked = departure.id === choice.departureId;
    byId("departures").append(row);
  }
}

// Updates

function showError(id, message) {
  const error = byId(id);
  error.textContent = message ?? "";
  error.hidden = message === null;
}

function addPriceLine(list, name, value, className = "") {
  const line = document.createElement("div");
  const term = document.createElement("dt");
  const detail = document.createElement("dd");

  line.className = className;
  term.textContent = name;
  detail.textContent = value;
  line.append(term, detail);
  list.append(line);
}

function updatePrice() {
  const vehicle = selectedVehicle();
  const total = formatCents(totalCents(vehicle, choice.peopleCount));
  const list = byId("price");

  list.replaceChildren();

  if (vehicle.priceCents > 0) {
    addPriceLine(list, vehicle.name, formatCents(vehicle.priceCents));
  }

  addPriceLine(
    list,
    plural(choice.peopleCount, "passagem", "passagens"),
    formatCents(PERSON_PRICE_CENTS * choice.peopleCount),
  );
  addPriceLine(list, "Total", total, "total");
}

function updateDepartures() {
  const vehicle = selectedVehicle();

  for (const input of form.querySelectorAll("[name=departure]")) {
    const departure = DEPARTURES.find((item) => item.id === input.value);
    const row = input.closest(".choice");
    row.classList.toggle("unavailable", !canBoard(departure, vehicle));
    row.querySelector(".choice-note").textContent = departureNote(departure, vehicle);
  }
}

function checkDeparture() {
  const departure = selectedDeparture();
  const vehicle = selectedVehicle();

  if (canBoard(departure, vehicle)) {
    return null;
  }

  if (vehicle.slots > 1) {
    return `O caminhão precisa de ${vehicle.slots} vagas juntas, e a saída das ${departure.time} não tem. Escolha outro horário.`;
  }

  return `A saída das ${departure.time} está lotada. Escolha outro horário.`;
}

function updateScreen() {
  const vehicle = selectedVehicle();

  byId("people-count").textContent = choice.peopleCount;
  byId("people-hint").textContent = `Até ${vehicle.maxPeople}, contando quem dirige`;
  byId("fewer-people").disabled = choice.peopleCount <= MIN_PEOPLE;
  byId("more-people").disabled = choice.peopleCount >= vehicle.maxPeople;
  byId("plate-field").hidden = vehicle.slots === 0;

  if (vehicle.slots === 0) {
    byId("people-hint").textContent = `Até ${vehicle.maxPeople} por reserva`;
  }

  updateDepartures();
  updatePrice();
  showError("departure-error", checkDeparture());
  drawDeck();
  byId("deck-caption").textContent = deckCaption();
}

// Sending

function checkField(id) {
  const input = byId(id);

  if (input.closest("[hidden]") !== null) {
    return true;
  }

  const message = FIELD_CHECKS[id](input.value);
  input.setAttribute("aria-invalid", String(message !== null));
  showError(`${id}-error`, message);

  return message === null;
}

function firstProblem() {
  if (checkDeparture() !== null) {
    Object.keys(FIELD_CHECKS).forEach(checkField);
    return form.querySelector("[name=departure]:checked");
  }

  const invalidIds = Object.keys(FIELD_CHECKS).filter((id) => !checkField(id));

  if (invalidIds.length === 0) {
    return null;
  }

  return byId(invalidIds[0]);
}

// Stands in for the server. Open the page with #sem-internet to see it fail.
function sendBooking() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (location.hash === "#sem-internet") {
        reject(new Error("Network unavailable"));
        return;
      }

      resolve({ code: "PA-4827" });
    }, SIMULATED_DELAY_MS);
  });
}

function setSending(isSending) {
  const button = byId("submit");
  button.disabled = isSending;
  button.textContent = isSending ? "Reservando…" : "Reservar";
}

function showConfirmation(code) {
  const departure = selectedDeparture();
  const details = byId("confirmation-details");

  byId("confirmation-text").textContent =
    `Chegue até ${departure.arriveBy} e mostre este código na entrada. Também mandamos o comprovante para o seu celular.`;
  details.replaceChildren();
  addPriceLine(details, "Código", code);
  addPriceLine(details, "Saída", departure.time);
  addPriceLine(details, "Nome", byId("full-name").value.trim());
  addPriceLine(
    details,
    "A pagar no embarque",
    formatCents(totalCents(selectedVehicle(), choice.peopleCount)),
    "total",
  );

  form.hidden = true;
  byId("confirmation").hidden = false;
  byId("confirmation-title").focus();
}

async function submitBooking(event) {
  event.preventDefault();

  if (byId("submit").disabled) {
    return;
  }

  showError("send-error", null);
  const problem = firstProblem();

  if (problem !== null) {
    problem.focus();
    return;
  }

  setSending(true);

  try {
    const booking = await sendBooking();
    showConfirmation(booking.code);
  } catch {
    showError(
      "send-error",
      "Não conseguimos enviar a reserva, e nada foi cobrado. Seus dados continuam aqui: confira a internet e toque em Reservar de novo.",
    );
  } finally {
    setSending(false);
  }
}

function changePeople(difference) {
  choice.peopleCount = limitPeople(choice.peopleCount + difference, selectedVehicle());
  updateScreen();
}

function changeChoice(event) {
  if (event.target.name === "vehicle") {
    choice.vehicleId = event.target.value;
    choice.peopleCount = limitPeople(choice.peopleCount, selectedVehicle());
    updateScreen();
  }

  if (event.target.name === "departure") {
    choice.departureId = event.target.value;
    updateScreen();
  }
}

function startNewBooking() {
  byId("confirmation").hidden = true;
  form.hidden = false;
  byId("full-name").focus();
}

function watchFields() {
  for (const id of Object.keys(FIELD_CHECKS)) {
    const input = byId(id);

    input.addEventListener("blur", () => {
      if (input.value !== "") {
        checkField(id);
      }
    });

    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      showError(`${id}-error`, null);
    });
  }
}

function showTravelDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(tomorrow);
  byId("travel-date").textContent = `amanhã, ${date}`;
}

function start() {
  showTravelDate();

  // Open the page with #sem-saidas to see the empty state.
  if (location.hash === "#sem-saidas") {
    document.querySelector(".water").hidden = true;
    form.hidden = true;
    byId("no-departures").hidden = false;
    return;
  }

  createChoices();
  watchFields();
  updateScreen();
  form.addEventListener("change", changeChoice);
  form.addEventListener("submit", submitBooking);
  byId("fewer-people").addEventListener("click", () => changePeople(-1));
  byId("more-people").addEventListener("click", () => changePeople(1));
  byId("new-booking").addEventListener("click", startNewBooking);
}

start();
