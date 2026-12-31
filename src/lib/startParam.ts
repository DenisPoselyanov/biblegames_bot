/** Telegram `start_param` parsing. Kept free of the SDK so it can be tested in node. */
export function parseKahootCodeFromStartParam(startParam: string): string | null {
  const match = /^kahoot_([A-Z0-9]{6})$/i.exec(startParam.trim());
  return match ? match[1].toUpperCase() : null;
}

/** Screen a launch link should open, or null to stay where the app started. */
export function startRoute(startParam: string): string | null {
  const code = parseKahootCodeFromStartParam(startParam);
  return code ? `/play/kahoot/join?code=${code}` : null;
}
