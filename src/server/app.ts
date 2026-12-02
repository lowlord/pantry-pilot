import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import { countEvents } from "./db";

type Ingredient = { name: string; quantity?: string; unit?: string };
type Recipe = { id: number; name: string; ingredients: Array<{ id: number; name: string; quantity: string | null; unit: string | null }> };
type GroceryItem = { name: string; quantity: string | null; unit: string | null; recipeName: string };

// The API. Every route the UI calls lives under /api. /health answers once the app can serve.
export function createApp(db: Database): Hono {
  const app = new Hono();
  app.get("/health", (c) => c.text("ok"));
  app.get("/api/events/count", (c) => c.json(countEvents(db)));

  app.post("/api/recipes", async (c) => {
    const body = await c.req.json<{ name: string; ingredients: Ingredient[] }>();
    if (!body.name || !body.ingredients || body.ingredients.length === 0) {
      return c.json({ error: "Recipe name and at least one ingredient required" }, 400);
    }
    if (body.ingredients.some((i) => !i.name)) {
      return c.json({ error: "All ingredients must have a name" }, 400);
    }

    db.exec("BEGIN TRANSACTION;");
    try {
      const result = db.query("INSERT INTO recipes (name) VALUES (?) RETURNING id").get(body.name) as { id: number };
      const recipeId = result.id;

      const insertIngredient = db.query("INSERT INTO ingredients (recipe_id, name, quantity, unit) VALUES (?, ?, ?, ?) RETURNING id");
      const ingredients: Recipe["ingredients"] = [];
      for (const ing of body.ingredients) {
        const ingResult = insertIngredient.get(recipeId, ing.name, ing.quantity ?? null, ing.unit ?? null) as { id: number };
        ingredients.push({ id: ingResult.id, name: ing.name, quantity: ing.quantity ?? null, unit: ing.unit ?? null });
      }

      db.exec("COMMIT;");
      return c.json({ id: recipeId, name: body.name, ingredients }, 201);
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  });

  app.get("/api/recipes", (c) => {
    const recipes = db.query("SELECT id, name FROM recipes").all() as { id: number; name: string }[];
    const result: Recipe[] = recipes.map((recipe) => {
      const ingredients = db.query("SELECT id, name, quantity, unit FROM ingredients WHERE recipe_id = ?").all(recipe.id) as { id: number; name: string; quantity: string | null; unit: string | null }[];
      return { ...recipe, ingredients };
    });
    return c.json(result);
  });

  app.get("/api/grocery-list", (c) => {
    const items = db.query(`
      SELECT i.name, i.quantity, i.unit, r.name AS recipeName
      FROM ingredients i
      JOIN recipes r ON i.recipe_id = r.id
      ORDER BY r.name, i.id
    `).all() as GroceryItem[];
    return c.json(items);
  });

  return app;
}
