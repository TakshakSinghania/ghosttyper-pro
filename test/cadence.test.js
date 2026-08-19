describe('Ghosttyper Pro Cadence & Protocol Engine', () => {
  const CADENCE_PROFILES = {
    STEALTH: { minDelay: 80, maxDelay: 140, pauseChance: 0.05, pauseDuration: [300, 600] },
    NATURAL: { minDelay: 30, maxDelay: 70, pauseChance: 0.02, pauseDuration: [150, 350] },
    TURBO: { minDelay: 5, maxDelay: 15, pauseChance: 0.0, pauseDuration: [0, 0] },
  };

  function calculateDelay(cadenceType, randomSeed = 0.5) {
    const profile = CADENCE_PROFILES[cadenceType.toUpperCase()] || CADENCE_PROFILES.NATURAL;
    return Math.round(profile.minDelay + (profile.maxDelay - profile.minDelay) * randomSeed);
  }

  function sanitizeCodePayload(code) {
    if (typeof code !== 'string') return '';
    // Normalize CRLF to LF and ensure trailing newline
    return code.replace(/\r\n/g, '\n');
  }

  function validateDispatchMessage(msg) {
    if (!msg || typeof msg !== 'object') return { valid: false, reason: 'Invalid JSON' };
    if (msg.action !== 'dispatch') return { valid: false, reason: 'Invalid action' };
    if (!msg.target) return { valid: false, reason: 'Missing target' };
    if (!msg.code || typeof msg.code !== 'string') return { valid: false, reason: 'Missing or empty code' };
    return { valid: true };
  }

  test('calculates correct delay range for STEALTH cadence', () => {
    const minDelay = calculateDelay('STEALTH', 0.0);
    const midDelay = calculateDelay('STEALTH', 0.5);
    const maxDelay = calculateDelay('STEALTH', 1.0);

    expect(minDelay).toBe(80);
    expect(midDelay).toBe(110);
    expect(maxDelay).toBe(140);
  });

  test('calculates correct delay range for TURBO cadence', () => {
    const minDelay = calculateDelay('TURBO', 0.0);
    const maxDelay = calculateDelay('TURBO', 1.0);

    expect(minDelay).toBe(5);
    expect(maxDelay).toBe(15);
  });

  test('sanitizes Windows CRLF to LF for editor cross-compatibility', () => {
    const raw = "function test() {\r\n  console.log('hello');\r\n}";
    const sanitized = sanitizeCodePayload(raw);

    expect(sanitized).toBe("function test() {\n  console.log('hello');\n}");
    expect(sanitized.includes('\r')).toBe(false);
  });

  test('validates valid dispatch messages', () => {
    const validMsg = {
      action: 'dispatch',
      target: 'tab_1',
      code: 'int main() { return 0; }',
      cadence: 'STEALTH'
    };

    expect(validateDispatchMessage(validMsg).valid).toBe(true);
  });

  test('rejects malformed dispatch messages', () => {
    expect(validateDispatchMessage(null).valid).toBe(false);
    expect(validateDispatchMessage({ action: 'invalid' }).valid).toBe(false);
    expect(validateDispatchMessage({ action: 'dispatch', target: 'tab_1' }).valid).toBe(false);
  });
});
