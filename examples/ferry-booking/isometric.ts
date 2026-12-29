import { addShape, createElement, createRadio, getElement } from "../page";
import {
  canBoard,
  checkName,
  checkPhone,
  checkPlate,
  countFreeSlots,
  DEPARTURES,
  findSpot,
  formatCents,
  isVehicleId,
  limitPeople,
  MIN_PEOPLE,
  PERSON_PRICE_CENTS,
  totalCents,
  VEHICLES,
} from "./booking-rules";
import type { Departure, Spot, Vehicle, VehicleId } from "./booking-rules";
import { drawFerry, drawVehicleIcon } from "./isometric-ferry";

interface Choice {
  vehicleId: VehicleId;
  departureId: string;
  peopleCount: number;
}

interface Booking {
  departure: Departure;
  vehicle: Vehicle;
  peopleCount: number;
  name: string;
}

interface Field {
  input: HTMLInputElement;
  check: (text: string) => string | null;
}

const SIMULATED_DELAY_MS = 1100;
const byId = (id: string) => getElement(id, HTMLElement);
const form = getElement("booking", HTMLFormElement);
const submitButton = getElement("submit", HTMLButtonElement);
const choice: Choice = { vehicleId: "car", departureId: "0830", peopleCount: 1 };

const FIELDS = [
  { input: getElement("full-name", HTMLInputElement), check: checkName },
  { input: getElement("phone", HTMLInputElement), check: checkPhone },
  { input: getElement("plate", HTMLInputElement), check: checkPlate },
];

const selectedVehicle = () => VEHICLES[choice.vehicleId];
const selectedDeparture = () => findDeparture(choice.departureId);

function findDeparture(id: string): Departure {
  const departure = DEPARTURES.find((item) => item.id === id);

  if (departure === undefined) {
    throw new Error(`Unknown departure: ${id}`);
  }

  return departure;
}

function plural(count: number, one: string, many: string): string {
  if (count === 1) {
    return `1 ${one}`;
  }

  return `${count} ${many}`;
}

// Choices

function createDeparture(departure: Departure): HTMLElement {
  const cell = createElement("label", "departure");
  const gauge = createElement("span", "gauge");
  gauge.setAttribute("aria-hidden", "true");

  const taken = departure.lanes.join("").length - countFreeSlots(departure.lanes);
  departure.lanes
    .join("")
    .split("")
    .forEach((slot, index) => gauge.append(createElement("i", index < taken ? "" : "open")));

  cell.append(
    createRadio("departure", departure.id, departure.id === choice.departureId),
    createElement("span", "departure-time", departure.time),
    createElement("span", "departure-note"),
    gauge,
  );

  return cell;
}

function createVehicle(id: VehicleId): HTMLElement {
  const vehicle = VEHICLES[id];
  const cell = createElement("label", "vehicle");
  const check = addShape(cell, "svg", {
    class: "check",
    viewBox: "0 0 20 20",
    "aria-hidden": "true",
  });
  const price = vehicle.priceCents === 0 ? "Só a passagem" : formatCents(vehicle.priceCents);

  addShape(check, "path", { d: "M4 10.5l4 4 8-9" });
  cell.prepend(createRadio("vehicle", id, id === choice.vehicleId));
  cell.append(
    createElement("span", "vehicle-name", vehicle.name),
    createElement("span", "vehicle-price", price),
  );

  return cell;
}

function departureNote(departure: Departure, vehicle: Vehicle): string {
  const free = countFreeSlots(departure.lanes);

  if (vehicle.slots === 0) {
    return "Tem lugar a pé";
  }

  if (free === 0) {
    return "Lotada";
  }

  if (!canBoard(departure, vehicle)) {
    return `Não cabe ${vehicle.name.toLowerCase()}`;
  }

  return plural(free, "vaga", "vagas");
}

// Updates

function showError(id: string, message: string | null): void {
  byId(id).textContent = message ?? "";
  byId(id).hidden = message === null;
}

function addLine(list: HTMLElement, name: string, value: string): void {
  const line = document.createElement("div");
  line.append(createElement("dt", "", name), createElement("dd", "", value));
  list.append(line);
}

function departureProblem(): string | null {
  const departure = selectedDeparture();
  const vehicle = selectedVehicle();

  if (canBoard(departure, vehicle)) {
    return null;
  }

  if (vehicle.slots > 1 && countFreeSlots(departure.lanes) > 0) {
    return `O caminhão precisa de ${vehicle.slots} vagas juntas, e a saída das ${departure.time} não tem. Escolha outro horário.`;
  }

  return `A saída das ${departure.time} está lotada. Escolha outro horário.`;
}

function describeSpot(spot: Spot | null, vehicle: Vehicle): string {
  if (spot === null) {
    return "Quem vai a pé fica no corredor ao lado da cabine.";
  }

  const first = spot.slotIndex + 1;
  const lane = `Você fica na fila ${spot.laneIndex + 1}`;

  if (vehicle.slots === 1) {
    return `${lane}, vaga ${first}.`;
  }

  return `${lane}, vagas ${first} e ${first + vehicle.slots - 1}.`;
}

function updateFerry(): void {
  const { lanes, time } = selectedDeparture();
  const vehicle = selectedVehicle();
  const spot = findSpot(lanes, vehicle.slots);
  const svg = getElement("ferry", SVGSVGElement);
  const point = drawFerry(svg, {
    lanes,
    spot,
    vehicleId: choice.vehicleId,
    peopleCount: choice.peopleCount,
  });
  const marker = byId("marker");
  const problem = departureProblem();

  showError("departure-error", problem);
  byId("ferry-caption").hidden = problem !== null;
  marker.hidden = point === null;

  if (point === null) {
    byId("ferry-caption").textContent = "";

    return;
  }

  const drawing = svg.getBoundingClientRect();
  const container = byId("ferry-area").getBoundingClientRect();
  marker.style.left = `${drawing.left - container.left + (point.left / 100) * drawing.width}px`;
  marker.style.top = `${drawing.top - container.top + (point.top / 100) * drawing.height}px`;
  byId("ferry-caption").textContent = `Saída das ${time}. ${describeSpot(spot, vehicle)}`;
}

function updateChoices(): void {
  const vehicle = selectedVehicle();

  document.querySelectorAll("#departures > .departure").forEach((cell, index) => {
    const departure = DEPARTURES[index];
    const note = cell.querySelector(".departure-note");

    if (departure === undefined || note === null) {
      return;
    }

    cell.classList.toggle("unavailable", !canBoard(departure, vehicle));
    note.textContent = departureNote(departure, vehicle);
  });

  byId("people-count").textContent = String(choice.peopleCount);
  byId("people-hint").textContent =
    vehicle.slots === 0
      ? `Até ${vehicle.maxPeople} por reserva`
      : `Até ${vehicle.maxPeople}, com quem dirige`;
  getElement("fewer-people", HTMLButtonElement).disabled = choice.peopleCount <= MIN_PEOPLE;
  getElement("more-people", HTMLButtonElement).disabled = choice.peopleCount >= vehicle.maxPeople;
  byId("plate-field").hidden = vehicle.slots === 0;
}

function updatePrice(): void {
  const vehicle = selectedVehicle();
  const list = byId("price");
  list.replaceChildren();

  if (vehicle.priceCents > 0) {
    addLine(list, vehicle.name, formatCents(vehicle.priceCents));
  }

  addLine(
    list,
    plural(choice.peopleCount, "passagem", "passagens"),
    formatCents(PERSON_PRICE_CENTS * choice.peopleCount),
  );
  byId("total").textContent = formatCents(totalCents(vehicle, choice.peopleCount));
}

function updateScreen(): void {
  updateChoices();
  updatePrice();
  updateFerry();
}

function changeChoice({ target }: Event): void {
  if (!(target instanceof HTMLInputElement)) {
    return;
  }

  if (target.name === "vehicle" && isVehicleId(target.value)) {
    choice.vehicleId = target.value;
    choice.peopleCount = limitPeople(choice.peopleCount, selectedVehicle());
    updateScreen();
  }

  if (target.name === "departure") {
    choice.departureId = target.value;
    updateScreen();
  }
}

function changePeople(difference: number): void {
  choice.peopleCount = limitPeople(choice.peopleCount + difference, selectedVehicle());
  updateChoices();
  updatePrice();

  if (choice.vehicleId === "foot") {
    updateFerry();
  }
}

// Sending

function checkField({ input, check }: Field): boolean {
  if (input.closest("[hidden]") !== null) {
    return true;
  }

  const message = check(input.value);
  input.setAttribute("aria-invalid", String(message !== null));
  showError(`${input.id}-error`, message);

  return message === null;
}

function firstProblem(): HTMLElement | null {
  const invalidFields = FIELDS.filter((field) => !checkField(field));

  if (departureProblem() !== null) {
    return form.querySelector<HTMLInputElement>("[name=departure]:checked");
  }

  return invalidFields[0]?.input ?? null;
}

function readBooking(): Booking {
  return {
    departure: selectedDeparture(),
    vehicle: selectedVehicle(),
    peopleCount: choice.peopleCount,
    name: getElement("full-name", HTMLInputElement).value.trim(),
  };
}

// Stands in for the server. Open the page with #sem-internet to see it fail.
function sendBooking(): Promise<{ code: string }> {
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

function setSending(isSending: boolean): void {
  submitButton.disabled = isSending;
  byId("submit-text").textContent = isSending ? "Reservando" : "Reservar lugar";
  byId("send-status").textContent = isSending ? "Enviando sua reserva" : "";
}

// The form can change while the booking is sent, so the ticket never reads it again.
function showTicket(code: string, { departure, vehicle, peopleCount, name }: Booking): void {
  const details = byId("ticket-details");

  byId("ticket-time").textContent = departure.time;
  byId("confirmation-text").textContent =
    `Chegue até ${departure.arriveBy} e mostre o código na entrada. O comprovante vai para o seu celular.`;
  details.replaceChildren();
  addLine(details, "Código", code);
  addLine(details, "Nome", name);
  addLine(details, "A pagar no embarque", formatCents(totalCents(vehicle, peopleCount)));

  form.hidden = true;
  byId("confirmation").hidden = false;
  byId("confirmation-title").focus();
}

async function submitBooking(): Promise<void> {
  if (submitButton.disabled) {
    return;
  }

  showError("send-error", null);
  const problem = firstProblem();

  if (problem !== null) {
    problem.focus();

    return;
  }

  const booking = readBooking();

  setSending(true);

  try {
    const { code } = await sendBooking();
    showTicket(code, booking);
  } catch (error) {
    console.error(error);
    showError(
      "send-error",
      "Não conseguimos enviar, e nada foi cobrado. Seus dados continuam aqui. Confira a internet e tente de novo.",
    );
  } finally {
    setSending(false);
  }
}

function startNewBooking(): void {
  byId("confirmation").hidden = true;
  form.hidden = false;
  updateFerry();
  byId("full-name").focus();
}

// Start

function watchFields(): void {
  for (const field of FIELDS) {
    const { input } = field;

    input.addEventListener("blur", () => {
      if (input.value !== "") {
        checkField(field);
      }
    });

    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      showError(`${input.id}-error`, null);
    });
  }
}

function showTravelDate(): void {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" }).format(tomorrow);
  byId("travel-date").textContent = `para amanhã, ${date}`;
}

function start(): void {
  showTravelDate();

  // Open the page with #sem-saidas to see the empty state.
  if (location.hash === "#sem-saidas") {
    form.hidden = true;
    byId("no-departures").hidden = false;

    return;
  }

  byId("departures").append(...DEPARTURES.map(createDeparture));

  // The icon is measured while it is drawn, so its cell has to be on the page first.
  for (const id of Object.keys(VEHICLES).filter(isVehicleId)) {
    const cell = createVehicle(id);
    byId("vehicles").append(cell);

    const icon = addShape(cell, "svg", { class: "vehicle-icon", "aria-hidden": "true" });
    cell.prepend(icon);
    drawVehicleIcon(icon, id);
  }

  watchFields();
  updateScreen();
  form.addEventListener("change", changeChoice);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitBooking().catch((error: unknown) => {
      console.error(error);
    });
  });
  byId("fewer-people").addEventListener("click", () => changePeople(-1));
  byId("more-people").addEventListener("click", () => changePeople(1));
  byId("new-booking").addEventListener("click", startNewBooking);
  new ResizeObserver(updateFerry).observe(byId("ferry-area"));
}

start();
