import React, { useState, useEffect, useRef } from "react";
import { create } from "zustand";
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
} from "lucide-react";
import * as d3 from "d3";
import { Label } from "./label";
import { Input } from "./input";
import { Slider } from "./slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

// Zustand Store
const useKnapsackStore = create((set) => ({
  items: [
    { id: 1, weight: 2, value: 3, name: "Item 1" },
    { id: 2, weight: 3, value: 4, name: "Item 2" },
    { id: 3, weight: 4, value: 5, name: "Item 3" },
    { id: 4, weight: 5, value: 6, name: "Item 4" },
  ],
  capacity: 8,
  algorithm: "bruteforce",
  isRunning: false,
  isPaused: false,
  currentStep: 0,
  steps: [],
  result: null,
  treeData: null,
  speed: 1000,

  setItems: (items) => set({ items }),
  setCapacity: (capacity) => set({ capacity }),
  setAlgorithm: (algorithm) => set({ algorithm }),
  setIsRunning: (isRunning) => set({ isRunning }),
  setIsPaused: (isPaused) => set({ isPaused }),
  setCurrentStep: (currentStep) => set({ currentStep }),
  setSteps: (steps) => set({ steps }),
  setResult: (result) => set({ result }),
  setTreeData: (treeData) => set({ treeData }),
  setSpeed: (speed) => set({ speed }),
  reset: () =>
    set({
      isRunning: false,
      isPaused: false,
      currentStep: 0,
      steps: [],
      result: null,
      treeData: null,
    }),
}));

// Tree Node Component
const TreeVisualization = ({ treeData, currentStep }) => {
  const svgRef = useRef();

  useEffect(() => {
    if (!treeData || !svgRef.current) return;

    const width = 1000;
    const height = 600;

    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3
      .select(svgRef.current)
      .attr("width", width)
      .attr("height", height)
      .attr("class", "bg-background");

    const g = svg.append("g").attr("transform", "translate(40, 40)");

    const treeLayout = d3.tree().size([width - 80, height - 80]);

    const root = d3.hierarchy(treeData);
    treeLayout(root);

    // Links
    g.selectAll(".link")
      .data(root.links())
      .enter()
      .append("path")
      .attr("class", "link")
      .attr(
        "d",
        d3
          .linkVertical()
          .x((d) => d.x)
          .y((d) => d.y)
      )
      .attr("fill", "none")
      .attr("stroke", "hsl(var(--muted-foreground))")
      .attr("stroke-width", 1.5)
      .attr("opacity", 0.4);

    // Nodes
    const node = g
      .selectAll(".node")
      .data(root.descendants())
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("transform", (d) => `translate(${d.x},${d.y})`);

    node
      .append("circle")
      .attr("r", 20)
      .attr("fill", (d) => {
        if (d.data.visited && currentStep >= d.data.step)
          return "hsl(var(--success))";
        if (d.data.isOptimal) return "hsl(var(--primary))";
        return "hsl(var(--background))";
      })
      .attr("stroke", "hsl(var(--border))")
      .attr("stroke-width", 2);

    node
      .append("text")
      .attr("dy", -25)
      .attr("text-anchor", "middle")
      .attr("class", "text-xs fill-foreground")
      .text((d) => d.data.Label);

    node
      .append("text")
      .attr("dy", 5)
      .attr("text-anchor", "middle")
      .attr("class", "text-xs font-bold fill-foreground")
      .text((d) => d.data.value);
  }, [treeData, currentStep]);

  return (
    <div className="border rounded-lg overflow-auto bg-background">
      <svg ref={svgRef}></svg>
    </div>
  );
};

// Algorithms
const algorithms = {
  bruteforce: (items, capacity) => {
    const steps = [];
    const tree = { Label: "Root", value: "", children: [] };
    let maxValue = 0;
    let bestCombination = [];
    let stepCounter = 0;

    const generateCombinations = (
      index,
      currentWeight,
      currentValue,
      combination,
      node
    ) => {
      if (index === items.length) {
        const isOptimal = currentValue > maxValue;
        if (isOptimal) {
          maxValue = currentValue;
          bestCombination = [...combination];
        }
        steps.push({
          step: stepCounter++,
          description: `Combination: [${combination
            .map((i) => items[i].name)
            .join(", ")}], Weight: ${currentWeight}, Value: ${currentValue}`,
          currentWeight,
          currentValue,
          isOptimal,
        });
        return;
      }

      // Include current item
      if (currentWeight + items[index].weight <= capacity) {
        const includeNode = {
          Label: `Include ${items[index].name}`,
          value: `W:${currentWeight + items[index].weight} V:${
            currentValue + items[index].value
          }`,
          children: [],
          visited: true,
          step: stepCounter,
        };
        node.children.push(includeNode);

        steps.push({
          step: stepCounter++,
          description: `Try including ${items[index].name}`,
          currentWeight: currentWeight + items[index].weight,
          currentValue: currentValue + items[index].value,
        });

        generateCombinations(
          index + 1,
          currentWeight + items[index].weight,
          currentValue + items[index].value,
          [...combination, index],
          includeNode
        );
      }

      // Exclude current item
      const excludeNode = {
        Label: `Exclude ${items[index].name}`,
        value: `W:${currentWeight} V:${currentValue}`,
        children: [],
        visited: true,
        step: stepCounter,
      };
      node.children.push(excludeNode);

      steps.push({
        step: stepCounter++,
        description: `Exclude ${items[index].name}`,
        currentWeight,
        currentValue,
      });

      generateCombinations(
        index + 1,
        currentWeight,
        currentValue,
        combination,
        excludeNode
      );
    };

    generateCombinations(0, 0, 0, [], tree);

    return {
      steps,
      result: { maxValue, items: bestCombination.map((i) => items[i]) },
      treeData: tree,
    };
  },

  recursive: (items, capacity) => {
    const steps = [];
    const tree = { Label: "Root", value: "", children: [] };
    let stepCounter = 0;

    const knapsack = (n, w, node) => {
      steps.push({
        step: stepCounter++,
        description: `knapsack(n=${n}, w=${w})`,
        currentWeight: capacity - w,
        currentValue: 0,
      });

      if (n === 0 || w === 0) {
        return 0;
      }

      if (items[n - 1].weight > w) {
        const excludeNode = {
          Label: `Exclude ${items[n - 1].name}`,
          value: `(${n - 1}, ${w})`,
          children: [],
          visited: true,
          step: stepCounter,
        };
        node.children.push(excludeNode);
        return knapsack(n - 1, w, excludeNode);
      }

      const includeNode = {
        Label: `Include ${items[n - 1].name}`,
        value: `(${n - 1}, ${w - items[n - 1].weight})`,
        children: [],
        visited: true,
        step: stepCounter,
      };
      const excludeNode = {
        Label: `Exclude ${items[n - 1].name}`,
        value: `(${n - 1}, ${w})`,
        children: [],
        visited: true,
        step: stepCounter,
      };

      node.children.push(includeNode, excludeNode);

      return Math.max(
        items[n - 1].value +
          knapsack(n - 1, w - items[n - 1].weight, includeNode),
        knapsack(n - 1, w, excludeNode)
      );
    };

    const maxValue = knapsack(items.length, capacity, tree);

    return {
      steps,
      result: { maxValue, items: [] },
      treeData: tree,
    };
  },

  memoization: (items, capacity) => {
    const steps = [];
    const tree = { Label: "Root", value: "", children: [] };
    const memo = {};
    let stepCounter = 0;

    const knapsack = (n, w, node) => {
      const key = `${n},${w}`;

      if (memo[key] !== undefined) {
        steps.push({
          step: stepCounter++,
          description: `Cache hit for knapsack(${n}, ${w}) = ${memo[key]}`,
          currentWeight: capacity - w,
          currentValue: memo[key],
        });
        return memo[key];
      }

      steps.push({
        step: stepCounter++,
        description: `Computing knapsack(${n}, ${w})`,
        currentWeight: capacity - w,
        currentValue: 0,
      });

      if (n === 0 || w === 0) {
        memo[key] = 0;
        return 0;
      }

      if (items[n - 1].weight > w) {
        const excludeNode = {
          Label: `Exclude ${items[n - 1].name}`,
          value: `(${n - 1}, ${w})`,
          children: [],
          visited: true,
          step: stepCounter,
        };
        node.children.push(excludeNode);
        memo[key] = knapsack(n - 1, w, excludeNode);
        return memo[key];
      }

      const includeNode = {
        Label: `Include ${items[n - 1].name}`,
        value: `(${n - 1}, ${w - items[n - 1].weight})`,
        children: [],
        visited: true,
        step: stepCounter,
      };
      const excludeNode = {
        Label: `Exclude ${items[n - 1].name}`,
        value: `(${n - 1}, ${w})`,
        children: [],
        visited: true,
        step: stepCounter,
      };

      node.children.push(includeNode, excludeNode);

      memo[key] = Math.max(
        items[n - 1].value +
          knapsack(n - 1, w - items[n - 1].weight, includeNode),
        knapsack(n - 1, w, excludeNode)
      );

      return memo[key];
    };

    const maxValue = knapsack(items.length, capacity, tree);

    return {
      steps,
      result: { maxValue, items: [] },
      treeData: tree,
    };
  },

  tabular: (items, capacity) => {
    const steps = [];
    const n = items.length;
    const dp = Array(n + 1)
      .fill(0)
      .map(() => Array(capacity + 1).fill(0));

    for (let i = 1; i <= n; i++) {
      for (let w = 1; w <= capacity; w++) {
        if (items[i - 1].weight <= w) {
          dp[i][w] = Math.max(
            items[i - 1].value + dp[i - 1][w - items[i - 1].weight],
            dp[i - 1][w]
          );

          steps.push({
            step: steps.length,
            description: `dp[${i}][${w}] = max(${items[i - 1].value} + dp[${
              i - 1
            }][${w - items[i - 1].weight}], dp[${i - 1}][${w}]) = ${dp[i][w]}`,
            currentWeight: w,
            currentValue: dp[i][w],
            table: dp.map((row) => [...row]),
          });
        } else {
          dp[i][w] = dp[i - 1][w];
          steps.push({
            step: steps.length,
            description: `dp[${i}][${w}] = dp[${i - 1}][${w}] = ${
              dp[i][w]
            } (item too heavy)`,
            currentWeight: w,
            currentValue: dp[i][w],
            table: dp.map((row) => [...row]),
          });
        }
      }
    }

    return {
      steps,
      result: { maxValue: dp[n][capacity], items: [] },
      treeData: null,
    };
  },

  spaceOptimized: (items, capacity) => {
    const steps = [];
    const n = items.length;
    let dp = Array(capacity + 1).fill(0);

    for (let i = 0; i < n; i++) {
      const newDp = [...dp];
      for (let w = items[i].weight; w <= capacity; w++) {
        newDp[w] = Math.max(dp[w], items[i].value + dp[w - items[i].weight]);

        steps.push({
          step: steps.length,
          description: `Processing ${items[i].name}: dp[${w}] = max(${dp[w]}, ${
            items[i].value
          } + dp[${w - items[i].weight}]) = ${newDp[w]}`,
          currentWeight: w,
          currentValue: newDp[w],
          array: [...newDp],
        });
      }
      dp = newDp;
    }

    return {
      steps,
      result: { maxValue: dp[capacity], items: [] },
      treeData: null,
    };
  },

  branchAndBound: (items, capacity) => {
    const steps = [];
    const tree = { Label: "Root", value: "Bound: 0", children: [] };
    let maxValue = 0;
    let bestCombination = [];
    let stepCounter = 0;

    const bound = (weight, value, index) => {
      if (weight >= capacity) return 0;

      let profitBound = value;
      let j = index;
      let totWeight = weight;

      while (j < items.length && totWeight + items[j].weight <= capacity) {
        totWeight += items[j].weight;
        profitBound += items[j].value;
        j++;
      }

      if (j < items.length) {
        profitBound +=
          (capacity - totWeight) * (items[j].value / items[j].weight);
      }

      return profitBound;
    };

    const sortedItems = [...items].sort(
      (a, b) => b.value / b.weight - a.value / a.weight
    );

    const branchAndBoundHelper = (
      index,
      currentWeight,
      currentValue,
      combination,
      node
    ) => {
      if (currentWeight <= capacity && currentValue > maxValue) {
        maxValue = currentValue;
        bestCombination = [...combination];
      }

      if (index === sortedItems.length) return;

      const upperBound = bound(currentWeight, currentValue, index);

      steps.push({
        step: stepCounter++,
        description: `Node at index ${index}, Weight: ${currentWeight}, Value: ${currentValue}, Bound: ${upperBound.toFixed(
          2
        )}`,
        currentWeight,
        currentValue,
        bound: upperBound,
      });

      if (upperBound <= maxValue) {
        steps.push({
          step: stepCounter++,
          description: `Pruned: bound ${upperBound.toFixed(
            2
          )} ≤ maxValue ${maxValue}`,
          currentWeight,
          currentValue,
        });
        return;
      }

      if (currentWeight + sortedItems[index].weight <= capacity) {
        const includeNode = {
          Label: `Include ${sortedItems[index].name}`,
          value: `W:${currentWeight + sortedItems[index].weight} V:${
            currentValue + sortedItems[index].value
          }`,
          children: [],
          visited: true,
          step: stepCounter,
        };
        node.children.push(includeNode);

        branchAndBoundHelper(
          index + 1,
          currentWeight + sortedItems[index].weight,
          currentValue + sortedItems[index].value,
          [...combination, index],
          includeNode
        );
      }

      const excludeNode = {
        Label: `Exclude ${sortedItems[index].name}`,
        value: `W:${currentWeight} V:${currentValue}`,
        children: [],
        visited: true,
        step: stepCounter,
      };
      node.children.push(excludeNode);

      branchAndBoundHelper(
        index + 1,
        currentWeight,
        currentValue,
        combination,
        excludeNode
      );
    };

    branchAndBoundHelper(0, 0, 0, [], tree);

    return {
      steps,
      result: { maxValue, items: bestCombination.map((i) => sortedItems[i]) },
      treeData: tree,
    };
  },
};

// Main Component
const KnapsackSimulator = () => {
  const store = useKnapsackStore();
  const [newItem, setNewItem] = useState({ weight: "", value: "", name: "" });

  const addItem = () => {
    if (newItem.weight && newItem.value && newItem.name) {
      const item = {
        id: Date.now(),
        weight: parseInt(newItem.weight),
        value: parseInt(newItem.value),
        name: newItem.name,
      };
      store.setItems([...store.items, item]);
      setNewItem({ weight: "", value: "", name: "" });
    }
  };

  const removeItem = (id) => {
    store.setItems(store.items.filter((item) => item.id !== id));
  };

  const runAlgorithm = () => {
    store.reset();
    const { steps, result, treeData } = algorithms[store.algorithm](
      store.items,
      store.capacity
    );
    store.setSteps(steps);
    store.setResult(result);
    store.setTreeData(treeData);
    store.setIsRunning(true);
  };

  const currentStepData = store.steps[store.currentStep];

  useEffect(() => {
    if (!store.isRunning || store.isPaused) return;

    const timer = setInterval(() => {
      if (store.currentStep < store.steps.length - 1) {
        store.setCurrentStep(store.currentStep + 1);
      } else {
        store.setIsRunning(false);
      }
    }, store.speed);

    return () => clearInterval(timer);
  }, [store.isRunning, store.isPaused, store.currentStep, store.speed]);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-screen-2xl mx-auto space-y-6">
        <div className="border rounded-lg p-6 bg-card">
          <h1 className="text-3xl font-bold mb-2">
            0/1 Knapsack Problem Simulator
          </h1>
          <p className="text-muted-foreground">
            Visualize and compare different algorithms for solving the knapsack
            problem
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <div className="border rounded-lg p-6 bg-card">
              <h2 className="text-xl font-semibold mb-4">Configuration</h2>

              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    Capacity
                  </Label>
                  <Input
                    type="number"
                    value={store.capacity}
                    onChange={(e) =>
                      store.setCapacity(parseInt(e.target.value) || 0)
                    }
                    className="w-full px-3 py-2 border rounded-md bg-muted h-11"
                    disabled={store.isRunning}
                  />
                </div>

                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    Algorithm
                  </Label>
                  <Select
                    value={store.algorithm}
                    onValueChange={(val) => store.setAlgorithm(val)}
                    disabled={store.isRunning}
                  >
                    <SelectTrigger className="w-full h-11">
                      <SelectValue placeholder="Choose Algorithm" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bruteforce">Brute Force</SelectItem>
                      <SelectItem value="recursive">
                        Recursive (No Memo)
                      </SelectItem>
                      <SelectItem value="memoization">
                        Memoization (Top-Down)
                      </SelectItem>
                      <SelectItem value="tabular">Tabular DP</SelectItem>
                      <SelectItem value="spaceOptimized">
                        Space Optimized DP
                      </SelectItem>
                      <SelectItem value="branchAndBound">
                        Branch and Bound
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    Speed (ms)
                  </Label>
                  <Slider
                    min={100}
                    max={2000}
                    step={100}
                    value={[store.speed]}
                    onValueChange={(val) => store.setSpeed(val[0])}
                    className="w-full"
                  />
                  <span className="text-sm text-muted-foreground">
                    {store.speed}ms
                  </span>
                </div>
              </div>
            </div>

            <div className="border rounded-lg p-6 bg-card">
              <h2 className="text-xl font-semibold mb-4">Items</h2>

              <div className="space-y-3 mb-4">
                {store.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 border rounded-md bg-muted"
                  >
                    <div>
                      <div className="font-medium">{item.name}</div>
                      <div className="text-sm text-muted-foreground">
                        Weight: {item.weight}, Value: {item.value}
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      disabled={store.isRunning}
                      className="p-2 hover:bg-muted rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <Input
                  type="text"
                  placeholder="Name"
                  value={newItem.name}
                  onChange={(e) =>
                    setNewItem({ ...newItem, name: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-md bg-muted h-11 text-sm"
                  disabled={store.isRunning}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder="Weight"
                    value={newItem.weight}
                    onChange={(e) =>
                      setNewItem({ ...newItem, weight: e.target.value })
                    }
                    className="px-3 py-2 border rounded-md bg-muted h-11 text-sm"
                    disabled={store.isRunning}
                  />
                  <Input
                    type="number"
                    placeholder="Value"
                    value={newItem.value}
                    onChange={(e) =>
                      setNewItem({ ...newItem, value: e.target.value })
                    }
                    className="px-3 py-2 border rounded-md bg-muted h-11 text-sm"
                    disabled={store.isRunning}
                  />
                </div>
                <button
                  onClick={addItem}
                  disabled={store.isRunning}
                  className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Add Item
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="border rounded-lg p-6 bg-card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">Visualization</h2>
                <div className="flex gap-2">
                  {!store.isRunning ? (
                    <button
                      onClick={runAlgorithm}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 flex items-center gap-2"
                    >
                      <Play className="w-4 h-4" /> Run
                    </button>
                  ) : (
                    <button
                      onClick={() => store.setIsPaused(!store.isPaused)}
                      className="px-4 py-2 border rounded-md hover:bg-muted flex items-center gap-2"
                    >
                      {store.isPaused ? (
                        <Play className="w-4 h-4" />
                      ) : (
                        <Pause className="w-4 h-4" />
                      )}
                      {store.isPaused ? "Resume" : "Pause"}
                    </button>
                  )}
                  <button
                    onClick={() => store.reset()}
                    className="px-4 py-2 border rounded-md hover:bg-muted flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset
                  </button>
                </div>
              </div>

              {store.treeData && (
                <TreeVisualization
                  treeData={store.treeData}
                  currentStep={store.currentStep}
                />
              )}

              {currentStepData && currentStepData.table && (
                <div className="overflow-auto">
                  <table className="w-full border-collapse text-sm">
                    <tbody>
                      {currentStepData.table.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) => (
                            <td
                              key={j}
                              className="border px-3 py-2 text-center"
                              style={{
                                backgroundColor:
                                  cell > 0
                                    ? "hsl(var(--primary) / 0.1)"
                                    : "transparent",
                              }}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {currentStepData && currentStepData.array && (
                <div className="flex gap-2 flex-wrap">
                  {currentStepData.array.map((val, i) => (
                    <div
                      key={i}
                      className="px-4 py-2 border rounded-md text-center"
                      style={{
                        backgroundColor:
                          val > 0 ? "hsl(var(--primary) / 0.1)" : "transparent",
                      }}
                    >
                      <div className="text-xs text-muted-foreground">{i}</div>
                      <div className="font-semibold">{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {currentStepData && (
              <div className="border rounded-lg p-6 bg-card">
                <h2 className="text-xl font-semibold mb-4">Current Step</h2>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Step:</span>
                    <span className="font-medium">
                      {store.currentStep + 1} / {store.steps.length}
                    </span>
                  </div>
                  <div className="p-3 bg-muted rounded-md">
                    <p className="text-sm">{currentStepData.description}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div>
                      <div className="text-sm text-muted-foreground">
                        Current Weight
                      </div>
                      <div className="text-lg font-semibold">
                        {currentStepData.currentWeight}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">
                        Current Value
                      </div>
                      <div className="text-lg font-semibold">
                        {currentStepData.currentValue}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {store.result && (
              <div className="border rounded-lg p-6 bg-card">
                <h2 className="text-xl font-semibold mb-4">Result</h2>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Maximum Value:
                    </span>
                    <span className="font-bold text-lg">
                      {store.result.maxValue}
                    </span>
                  </div>
                  {store.result.items.length > 0 && (
                    <div>
                      <div className="text-sm text-muted-foreground mb-2">
                        Selected Items:
                      </div>
                      <div className="space-y-1">
                        {store.result.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="p-2 bg-muted rounded-md text-sm"
                          >
                            {item.name} - Weight: {item.weight}, Value:{" "}
                            {item.value}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default KnapsackSimulator;
