import assert from "node:assert/strict";
import { test } from "node:test";
import { milestoneState, roadLength, roadPosition } from "./road.ts";

const goals = [100, 250, 500];

test("the auto sits between the right two stones", () => {
  assert.equal(roadPosition(0, goals), 0);
  assert.equal(roadPosition(50, goals), 0.5);
  assert.equal(roadPosition(100, goals), 1);
  assert.equal(roadPosition(175, goals), 1.5);
  assert.equal(roadPosition(500, goals), roadLength(goals));
  assert.equal(roadPosition(9999, goals), roadLength(goals));
});

test("exactly one stone is next, until all are reached", () => {
  assert.deepEqual(goals.map((goal) => milestoneState(goal, 100, goals)), ["reached", "next", "ahead"]);
  assert.deepEqual(goals.map((goal) => milestoneState(goal, 0, goals)), ["next", "ahead", "ahead"]);
  assert.deepEqual(goals.map((goal) => milestoneState(goal, 500, goals)), ["reached", "reached", "reached"]);
});
