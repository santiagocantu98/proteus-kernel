import { describe, it, expect, beforeEach } from 'vitest';
import { RelationshipsResource } from '../../src/resources/relationships';
import { DevAdapter } from '../../src/modes/dev';
import { NotFoundError } from '../../src/errors';

describe('RelationshipsResource', () => {
  let adapter: DevAdapter;
  let relationships: RelationshipsResource;

  beforeEach(async () => {
    adapter = new DevAdapter();
    await adapter.initialize();
    relationships = new RelationshipsResource(adapter);
  });

  describe('create()', () => {
    it('creates relationship between two records', async () => {
      const rel = await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      expect(rel.id).toMatch(/^rel_/);
      expect(rel.source_id).toBe('rec_A');
      expect(rel.target_id).toBe('rec_B');
      expect(rel.relationship_type).toBe('knows');
      expect(rel.created_by_module).toBe('module:dev');
      expect(rel.created_at).toBeInstanceOf(Date);
    });

    it('includes optional data', async () => {
      const rel = await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'works_at',
        data: { title: 'CEO' },
      });

      expect(rel.data).toEqual({ title: 'CEO' });
    });
  });

  describe('get()', () => {
    it('returns relationship by ID', async () => {
      const created = await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      const found = await relationships.get(created.id);

      expect(found).not.toBeNull();
      expect(found?.id).toBe(created.id);
      expect(found?.source_id).toBe('rec_A');
    });

    it('returns null for non-existent ID', async () => {
      const found = await relationships.get('rel_nonexistent');

      expect(found).toBeNull();
    });
  });

  describe('getOrThrow()', () => {
    it('returns relationship when exists', async () => {
      const created = await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      const found = await relationships.getOrThrow(created.id);

      expect(found.id).toBe(created.id);
    });

    it('throws NotFoundError for non-existent ID', async () => {
      await expect(
        relationships.getOrThrow('rel_nonexistent')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('forRecord()', () => {
    it('returns all relationships involving a record', async () => {
      // A knows B (A is source)
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });
      // C knows A (A is target)
      await relationships.create({
        source_id: 'rec_C',
        target_id: 'rec_A',
        relationship_type: 'knows',
      });
      // D knows E (A is not involved)
      await relationships.create({
        source_id: 'rec_D',
        target_id: 'rec_E',
        relationship_type: 'knows',
      });

      const rels = await relationships.forRecord('rec_A');

      expect(rels).toHaveLength(2);
    });
  });

  describe('from()', () => {
    it('returns outgoing relationships', async () => {
      // A knows B
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });
      // A manages C
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_C',
        relationship_type: 'manages',
      });
      // D knows A (incoming, should not be included)
      await relationships.create({
        source_id: 'rec_D',
        target_id: 'rec_A',
        relationship_type: 'knows',
      });

      const rels = await relationships.from('rec_A');

      expect(rels).toHaveLength(2);
      expect(rels.every(r => r.source_id === 'rec_A')).toBe(true);
    });
  });

  describe('to()', () => {
    it('returns incoming relationships', async () => {
      // B knows A (A is target)
      await relationships.create({
        source_id: 'rec_B',
        target_id: 'rec_A',
        relationship_type: 'knows',
      });
      // C knows A (A is target)
      await relationships.create({
        source_id: 'rec_C',
        target_id: 'rec_A',
        relationship_type: 'knows',
      });
      // A knows D (outgoing, should not be included)
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_D',
        relationship_type: 'knows',
      });

      const rels = await relationships.to('rec_A');

      expect(rels).toHaveLength(2);
      expect(rels.every(r => r.target_id === 'rec_A')).toBe(true);
    });
  });

  describe('delete()', () => {
    it('removes relationship', async () => {
      const rel = await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      await relationships.delete(rel.id);

      const found = await relationships.get(rel.id);
      expect(found).toBeNull();
    });

    it('throws NotFoundError for non-existent', async () => {
      await expect(
        relationships.delete('rel_nonexistent')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('query with type filter', () => {
    it('filters by relationship_type', async () => {
      // A works_at B
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'works_at',
      });
      // A knows C
      await relationships.create({
        source_id: 'rec_A',
        target_id: 'rec_C',
        relationship_type: 'knows',
      });

      const rels = await relationships.from('rec_A', { relationship_type: 'works_at' });

      expect(rels).toHaveLength(1);
      expect(rels[0].relationship_type).toBe('works_at');
    });
  });
});
