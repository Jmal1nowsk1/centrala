/**
 * IVR menu (nawigacja po przyciskach DTMF).
 *
 * Czysty resolver — bez I/O, w pełni testowalny jednostkowo.
 * Wejście: opcje menu (cyfra -> docelowa kolejka/extension) + cyfra naciśnięta przez rozmówcę.
 * Wyjście: docelowy extension albo błąd "unknown_digit" (rozpoznawalny, deterministyczny).
 */

export interface IvrMenuOption {
  /** Cyfra DTMF (np. "1"), wciskana przez rozmówcę. */
  digit: string;
  /** Docelowy extension/kolejka (trafia do pola Extn akcji Originate). */
  destination: string;
  /** Nazwa opcji w menu (np. "Sprzedaż") — opcjonalna, dla komunikatu. */
  label?: string | undefined;
}

export interface IvrSelectionInput {
  options: IvrMenuOption[];
  /** Zbita sekwencja DTMF; bierzemy ostatnią cyfrę jako wybór.menu */
  pressed: string;
}

export type IvrResolution =
  | { kind: 'matched'; digit: string; destination: string; label: string | null }
  | { kind: 'unknown_digit'; digit: string };

/** Czysty resolver wyboru z menu IVR. Deterministyczny — ta sama para (opcje, cyfra) => ten sam wynik. */
export function resolveIvrSelection(input: IvrSelectionInput): IvrResolution {
  const digits = input.pressed.replace(/[^0-9*#]/g, '');
  const last = digits.slice(-1);
  const option = input.options.find((opt) => opt.digit === last);
  if (option === undefined) {
    return { kind: 'unknown_digit', digit: last };
  }
  return {
    kind: 'matched',
    digit: option.digit,
    destination: option.destination,
    label: option.label ?? null,
  };
}

/** Buduje czysty tekst komunikatu menu (kolejność stabilna: wg wejścia, bez losowości). */
export function renderIvrMenuText(options: IvrMenuOption[]): string {
  const lines = options.map((opt) => `${opt.digit}. ${opt.label ?? opt.destination}`);
  return lines.join('\n');
}
