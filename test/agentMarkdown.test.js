import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAgentFriendly404Markdown,
  getAgentMarkdown,
  selectDocumentRepresentation,
} from '../server/lib/agentMarkdown.js';

test('defaults browser and wildcard requests to HTML', () => {
  assert.equal(selectDocumentRepresentation(undefined), 'html');
  assert.equal(selectDocumentRepresentation('*/*'), 'html');
  assert.equal(
    selectDocumentRepresentation('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'),
    'html',
  );
});

test('honors explicit Markdown requests and q-values', () => {
  assert.equal(selectDocumentRepresentation('text/markdown'), 'markdown');
  assert.equal(
    selectDocumentRepresentation('text/html;q=0.5, text/markdown;q=0.9'),
    'markdown',
  );
  assert.equal(
    selectDocumentRepresentation('text/markdown;q=0.4, text/html;q=0.8'),
    'html',
  );
  assert.equal(selectDocumentRepresentation('application/json'), null);
});

test('renders useful Markdown for agents and 404 recovery', () => {
  const home = getAgentMarkdown('/');
  assert.match(home, /^# South Florida Patio/);
  assert.match(home, /sitemap\.xml/);
  assert.match(home, /llms\.txt/);
  assert.equal(getAgentMarkdown('/not-a-real-page'), null);

  const notFound = getAgentFriendly404Markdown();
  assert.match(notFound, /^# 404/);
  assert.match(notFound, /Where to look next/);
  assert.match(notFound, /sitemap\.xml/);
});