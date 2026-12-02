import { useState, useEffect } from "react";

type Ingredient = { name: string; quantity: string; unit: string };
type GroceryItem = { name: string; quantity: string | null; unit: string | null; recipeName: string };

// The first screen. Phase 1 replaces this with the product's one most important action.
export function App() {
  const [recipeName, setRecipeName] = useState("");
  const [ingredients, setIngredients] = useState<Ingredient[]>([{ name: "", quantity: "", unit: "" }]);
  const [groceryList, setGroceryList] = useState<GroceryItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchGroceryList();
  }, []);

  async function fetchGroceryList() {
    try {
      const res = await fetch("/api/grocery-list");
      if (res.ok) {
        setGroceryList(await res.json());
      }
    } catch (err) {
      console.error("Failed to fetch grocery list:", err);
    }
  }

  function addIngredientRow() {
    setIngredients([...ingredients, { name: "", quantity: "", unit: "" }]);
  }

  function removeIngredient(index: number) {
    setIngredients(ingredients.filter((_, i) => i !== index));
  }

  function updateIngredient(index: number, field: keyof Ingredient, value: string) {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], [field]: value } as Ingredient;
    setIngredients(updated);
  }

  async function saveRecipe() {
    setError("");
    if (!recipeName.trim()) {
      setError("Recipe name is required");
      return;
    }
    if (ingredients.some((i) => !i.name.trim())) {
      setError("All ingredients must have a name");
      return;
    }

    try {
      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: recipeName,
          ingredients: ingredients.map((i) => {
            const ing: { name: string; quantity?: string; unit?: string } = { name: i.name };
            if (i.quantity) ing.quantity = i.quantity;
            if (i.unit) ing.unit = i.unit;
            return ing;
          }),
        }),
      });

      if (res.ok) {
        setRecipeName("");
        setIngredients([{ name: "", quantity: "", unit: "" }]);
        await fetchGroceryList();
      } else {
        const data = await res.json();
        setError(data.error || "Failed to save recipe");
      }
    } catch (err) {
      setError("Failed to save recipe");
      console.error(err);
    }
  }

  const canSave = recipeName.trim() && ingredients.every((i) => i.name.trim());

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1 style={{ fontSize: "1.5rem", marginBottom: "1.5rem" }}>Pantry Pilot</h1>

      <section style={{ marginBottom: "2rem" }}>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Add a Recipe</h2>
        {error && <div style={{ color: "#c00", marginBottom: "1rem" }}>{error}</div>}
        <div style={{ marginBottom: "1rem" }}>
          <label style={{ display: "block", marginBottom: "0.25rem", fontWeight: 500 }}>Recipe name</label>
          <input
            type="text"
            value={recipeName}
            onChange={(e) => setRecipeName(e.target.value)}
            style={{ width: "100%", padding: "0.5rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: 4, boxSizing: "border-box" }}
            placeholder="e.g., Pasta"
          />
        </div>

        <div style={{ marginBottom: "1rem" }}>
          <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 500 }}>Ingredients</label>
          {ingredients.map((ing, i) => (
            <div key={i} style={{ marginBottom: "0.75rem", border: "1px solid #e0e0e0", borderRadius: 4, padding: "0.5rem", boxSizing: "border-box" }}>
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <input
                  type="text"
                  value={ing.name}
                  onChange={(e) => updateIngredient(i, "name", e.target.value)}
                  placeholder="ingredient name"
                  style={{ flex: 1, padding: "0.5rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: 4, minHeight: 44, boxSizing: "border-box", minWidth: 0 }}
                />
                {ingredients.length > 1 && (
                  <button
                    onClick={() => removeIngredient(i)}
                    style={{ padding: "0.5rem 0.75rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: 4, background: "#fff", cursor: "pointer", minHeight: 44, flexShrink: 0 }}
                    type="button"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="text"
                  value={ing.quantity}
                  onChange={(e) => updateIngredient(i, "quantity", e.target.value)}
                  placeholder="quantity"
                  style={{ flex: 1, padding: "0.5rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: 4, minHeight: 44, boxSizing: "border-box", minWidth: 0 }}
                />
                <input
                  type="text"
                  value={ing.unit}
                  onChange={(e) => updateIngredient(i, "unit", e.target.value)}
                  placeholder="unit"
                  style={{ flex: 1, padding: "0.5rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: 4, minHeight: 44, boxSizing: "border-box", minWidth: 0 }}
                />
              </div>
            </div>
          ))}
          <button
            onClick={addIngredientRow}
            style={{ padding: "0.5rem 1rem", fontSize: "1rem", border: "1px solid #666", borderRadius: 4, background: "#fff", cursor: "pointer", minHeight: 44, marginTop: "0.5rem" }}
            type="button"
          >
            Add ingredient
          </button>
        </div>

        <button
          onClick={saveRecipe}
          disabled={!canSave}
          style={{
            padding: "0.75rem 1.5rem",
            fontSize: "1rem",
            border: "none",
            borderRadius: 4,
            background: canSave ? "#007bff" : "#ccc",
            color: "#fff",
            cursor: canSave ? "pointer" : "not-allowed",
            minHeight: 44,
            fontWeight: 500,
          }}
          type="button"
        >
          Save Recipe
        </button>
      </section>

      <section>
        <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Grocery List</h2>
        {groceryList.length === 0 ? (
          <p style={{ color: "#666" }}>No ingredients yet. Add a recipe to see your list.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {groceryList.map((item, i) => (
              <li key={i} style={{ padding: "0.5rem 0", borderBottom: "1px solid #eee", overflowWrap: "anywhere" }}>
                {item.name}
                {item.quantity && ` ${item.quantity}`}
                {item.unit && ` ${item.unit}`}
                <span style={{ color: "#666", fontSize: "0.875rem" }}> (from {item.recipeName})</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
