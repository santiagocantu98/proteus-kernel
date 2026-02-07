import { describe, it, expect, beforeEach } from 'vitest';
import { DevAdapter } from '../../src/modes/dev';

describe('DevAdapter Relationships', () => {
  let adapter: DevAdapter;

  beforeEach(async () => {
    adapter = new DevAdapter();
    await adapter.initialize();
  });

  describe('createRelationship', () => {
    it('creates relationship with all fields', async () => {
      const rel = await adapter.createRelationship({
        source_id: 'rec_person_123',
        target_id: 'rec_org_456',
        relationship_type: 'works_at',
        data: { title: 'Engineer' },
      });

      expect(rel.id).toMatch(/^rel_/);
      expect(rel.source_id).toBe('rec_person_123');
      expect(rel.target_id).toBe('rec_org_456');
      expect(rel.relationship_type).toBe('works_at');
      expect(rel.data).toEqual({ title: 'Engineer' });
      expect(rel.created_by_module).toBe('module:dev');
      expect(rel.created_at).toBeInstanceOf(Date);
    });
  });

  describe('getRelationship', () => {
    it('returns relationship by ID', async () => {
      const created = await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      const found = await adapter.getRelationship(created.id);
      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
    });

    it('returns null for non-existent relationship', async () => {
      const found = await adapter.getRelationship('rel_nonexistent');
      expect(found).toBeNull();
    });
  });

  describe('listRelationships', () => {
    it('finds relationships by record_id (either direction)', async () => {
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });
      await adapter.createRelationship({
        source_id: 'rec_C',
        target_id: 'rec_A',
        relationship_type: 'manages',
      });

      const rels = await adapter.listRelationships({ record_id: 'rec_A' });
      expect(rels).toHaveLength(2);
    });

    it('finds relationships by source_id', async () => {
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_C',
        relationship_type: 'knows',
      });

      const rels = await adapter.listRelationships({ source_id: 'rec_A' });
      expect(rels).toHaveLength(2);
    });

    it('finds relationships by target_id', async () => {
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });
      await adapter.createRelationship({
        source_id: 'rec_C',
        target_id: 'rec_B',
        relationship_type: 'manages',
      });

      const rels = await adapter.listRelationships({ target_id: 'rec_B' });
      expect(rels).toHaveLength(2);
    });

    it('filters by relationship_type', async () => {
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'works_at',
      });
      await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_C',
        relationship_type: 'knows',
      });

      const rels = await adapter.listRelationships({
        source_id: 'rec_A',
        relationship_type: 'works_at',
      });
      expect(rels).toHaveLength(1);
      expect(rels[0].relationship_type).toBe('works_at');
    });

    it('supports pagination', async () => {
      for (let i = 0; i < 5; i++) {
        await adapter.createRelationship({
          source_id: 'rec_A',
          target_id: `rec_${i}`,
          relationship_type: 'knows',
        });
      }

      const page1 = await adapter.listRelationships({
        source_id: 'rec_A',
        limit: 2,
        offset: 0,
      });
      expect(page1).toHaveLength(2);

      const page2 = await adapter.listRelationships({
        source_id: 'rec_A',
        limit: 2,
        offset: 2,
      });
      expect(page2).toHaveLength(2);
    });
  });

  describe('deleteRelationship', () => {
    it('deletes relationship', async () => {
      const rel = await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      });

      await adapter.deleteRelationship(rel.id);

      const found = await adapter.getRelationship(rel.id);
      expect(found).toBeNull();
    });

    it('throws for non-existent relationship', async () => {
      await expect(
        adapter.deleteRelationship('rel_nonexistent')
      ).rejects.toThrow('not found');
    });
  });
});
