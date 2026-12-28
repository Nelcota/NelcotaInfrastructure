// Each case shows the mistake and the accepted way. If a Bun update changes a rule, its test fails.
export interface LintCase {
  rule: string;
  file?: string;
  wrong: string;
  right: string;
}
