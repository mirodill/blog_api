import assert from 'node:assert/strict';
import test from 'node:test';
import { updateProject } from '../src/controllers/project.controller.js';
import Project from '../src/models/project.model.js';

test('parses comma-separated technologies when updating a project', async () => {
  const originalGetById = Project.getById;
  const originalUpdate = Project.update;
  let savedProject;
  Project.getById = async () => ({
    id: 'project-id',
    title: 'Existing project',
    slug: 'existing-project',
    built_with: ['Old technology']
  });
  Project.update = async (_id, data) => {
    savedProject = data;
    return data;
  };
  const response = {
    json(payload) {
      this.payload = payload;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    }
  };

  try {
    await updateProject({
      params: { id: 'project-id' },
      body: { built_with: 'React, Node.js' }
    }, response);

    assert.deepEqual(savedProject.built_with, ['React', 'Node.js']);
    assert.equal(response.payload.success, true);
  } finally {
    Project.getById = originalGetById;
    Project.update = originalUpdate;
  }
});
