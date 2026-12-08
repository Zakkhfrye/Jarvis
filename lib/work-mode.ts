export const workspaceModes = ["personal", "work"] as const;
export type WorkspaceMode = typeof workspaceModes[number];

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return value === "personal" || value === "work";
}

export function calculate(expression: string): number {
  const input = expression.trim().replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-");
  if (!input || input.length > 160) throw new Error("Enter an expression up to 160 characters.");
  const tokens = input.match(/\d+(?:\.\d*)?|\.\d+|[()+\-*/]|\S/g) ?? [];
  let cursor = 0;
  const invalid = () => new Error("Use numbers, parentheses and the +, −, × and ÷ operators.");

  function factor(): number {
    const token = tokens[cursor++];
    if (token === "+" || token === "-") {
      const value = factor();
      return token === "-" ? -value : value;
    }
    if (token === "(") {
      const value = sum();
      if (tokens[cursor++] !== ")") throw invalid();
      return value;
    }
    if (token && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) return Number(token);
    throw invalid();
  }

  function product() {
    let value = factor();
    while (tokens[cursor] === "*" || tokens[cursor] === "/") {
      const operator = tokens[cursor++];
      const next = factor();
      if (operator === "/" && next === 0) throw new Error("Division by zero is undefined.");
      value = operator === "*" ? value * next : value / next;
    }
    return value;
  }

  function sum() {
    let value = product();
    while (tokens[cursor] === "+" || tokens[cursor] === "-") {
      const operator = tokens[cursor++];
      const next = product();
      value = operator === "+" ? value + next : value - next;
    }
    return value;
  }

  const value = sum();
  if (cursor !== tokens.length) throw invalid();
  if (!Number.isFinite(value)) throw new Error("The result is outside the calculator’s range.");
  return Number(value.toPrecision(14));
}

export function workReply(prompt: string): string {
  const input = prompt.trim();
  const arithmetic = /^(?:calculate|compute)\s*:?[ \t]+(.+)$/i.exec(input);
  if (arithmetic) {
    try { return `Result: ${calculate(arithmetic[1])}`; }
    catch (error) { return error instanceof Error ? error.message : "The expression could not be calculated."; }
  }
  if (/^(?:plan my day|priorities|prioritize)[.!]?$/i.test(input)) {
    return "1. List the outcomes due today.\n2. Choose the one with the highest impact and block focused time.\n3. Batch smaller tasks and put unresolved work on tomorrow’s list.";
  }
  if (/^(?:meeting agenda|create an agenda|draft an agenda)[.!]?$/i.test(input)) {
    return "Meeting agenda\n\nObjective: [decision or outcome]\n1. Review context and constraints (5 min).\n2. Discuss options and decide next steps (15 min).\n3. Confirm owners, deadlines, and follow-up (5 min).";
  }
  if (/^(?:draft an email|email outline|email template)[.!]?$/i.test(input)) {
    return "Subject: [Topic and requested action]\n\nHello [Name],\n\n[State the purpose and relevant context in one or two sentences.]\n\n[Specify the action or decision needed, with a date if appropriate.]\n\nThank you,\n[Your name]";
  }
  if (/^(?:show (?:my )?tasks|personal tasks)[.!]?$/i.test(input)) {
    return "Open Personal tasks to review or update your local task list.";
  }
  if (/^(?:hello|hi|good morning|good afternoon)(?:,? jarvis)?[.!]?$/i.test(input)) {
    return "Hello, Zakk. I can help you plan priorities, draft an agenda or email outline, and run calculations.";
  }
  return "This on-device workspace supports “Plan my day,” “Meeting agenda,” “Draft an email,” and calculations such as “Calculate 18 × 7.”";
}
