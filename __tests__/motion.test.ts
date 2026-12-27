// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import postcss, { type AtRule, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';

const css = postcss.parse(readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf8'));

function media(params: string) {
  const found: AtRule[] = [];
  css.walkAtRules('media', (rule) => { if (rule.params === params) found.push(rule); });
  return found;
}

function declarations(at: AtRule, selector: string) {
  const values: Record<string, string> = {};
  at.walkRules((rule: Rule) => {
    if (rule.selectors.includes(selector)) rule.walkDecls((decl) => { values[decl.prop] = decl.value; });
  });
  return values;
}

describe('motion rules', () => {
  it('animates only transform and opacity, between 150 and 300 ms except the equaliser', () => {
    const names: string[] = [];
    css.walkAtRules('keyframes', (frames) => {
      names.push(frames.params);
      frames.walkDecls((decl) => expect(['transform', 'opacity']).toContain(decl.prop));
    });
    expect(names.sort()).toEqual(['mh-eq', 'mh-fade', 'mh-pop']);
    const infinite: string[] = [];
    css.walkDecls('animation', (decl) => {
      if (decl.value.includes('infinite')) infinite.push((decl.parent as Rule).selector);
      else if (decl.value !== 'none') {
        const ms = Number(/(\d+)ms/.exec(decl.value)?.[1]);
        expect(ms).toBeGreaterThanOrEqual(150);
        expect(ms).toBeLessThanOrEqual(300);
      }
    });
    expect(infinite).toEqual(['.mh-eq > i']);
  });

  it('switches every animation off under reduced motion', () => {
    const [reduced] = media('(prefers-reduced-motion: reduce)');
    for (const selector of ['.mh-fade', '.mh-pop', '.mh-eq > i']) {
      expect(declarations(reduced, selector).animation).toBe('none');
    }
    expect(declarations(reduced, '*')['transition-duration']).toBe('0.01ms');
  });

  it('shows the volume control only on wide screens with a fine pointer, or when silent', () => {
    let base = '';
    css.walkRules((rule) => {
      if (rule.parent?.type === 'root' && rule.selectors.includes('.mh-volume:not([data-silent])')) rule.walkDecls('display', (decl) => { base = decl.value; });
    });
    expect(base).toBe('none');
    const [desktop] = media('(min-width: 640px) and (pointer: fine)');
    expect(declarations(desktop, '.mh-volume:not([data-silent])').display).toBe('flex');
  });
});
