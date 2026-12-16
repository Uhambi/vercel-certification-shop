import { tool } from "ai";
import { start } from "workflow/api";
import { z } from "zod";
import {
  ApiRequestError,
  getCategories,
  getOrder,
  getProductById,
  getProductsPage,
  getProductStock,
} from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { returnFlow } from "@/lib/workflows/return-flow";

const SEARCH_PAGE_SIZE = 10;

export const searchProducts = tool({
  description: `Search the Vercel swag store product catalog. Use this whenever the user asks about products, what the store sells, or wants recommendations. Optionally narrow results to a single category. For questions about one specific product, use getProductDetails instead.`,
  inputSchema: z.object({
    query: z
      .string()
      .optional()
      .describe(
        `Optional free-text search terms describing what the user is looking for, e.g. 'hoodie' or 'water bottle'.`,
      ),
    category: z
      .string()
      .optional()
      .describe(
        `Optional category slug to filter results. Only set this when the user clearly wants a specific category. Use the getAllCategories tool to get all valid categories.`,
      ),
    page: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe(
        `Optional page of results, starting at 1. Ask for the next page when the user wants to see more products.`,
      ),
  }),
  execute: async ({ query, category, page = 1 }) => {
    "use step";
    try {
      const { data: products, meta } = await getProductsPage({
        search: query,
        category,
        page,
        limit: SEARCH_PAGE_SIZE,
      });
      return {
        count: products.length,
        total: meta.pagination.total,
        page,
        hasMore: meta.pagination.hasNextPage,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          image: p.images[0],
          price: p.price,
          currency: p.currency,
          formattedPrice: formatPrice(p.price, p.currency),
          category: p.category,
          description: p.description,
        })),
      };
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : "Unknown error";
      return { count: 0, products: [], error: message };
    }
  },
});

export const getProductDetails = tool({
  description: `Get the full details of a single product in the Vercel swag store, including its description, price, images, tags and current stock. Use this when the user asks about a specific product. Call searchProducts first if you don't know the product's id or slug.`,
  inputSchema: z.object({
    productId: z
      .string()
      .describe("The product id or slug, as returned by searchProducts."),
  }),
  execute: async ({ productId }) => {
    "use step";
    try {
      const [product, stock] = await Promise.all([
        getProductById(productId),
        getProductStock(productId),
      ]);
      return {
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description,
          price: product.price,
          currency: product.currency,
          formattedPrice: formatPrice(product.price, product.currency),
          category: product.category,
          images: product.images,
          tags: product.tags,
        },
        stock: {
          quantity: stock.stock,
          inStock: stock.inStock,
          lowStock: stock.lowStock,
        },
      };
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : "Unknown error";
      return { error: message };
    }
  },
});

export const getAllCategories = tool({
  description: `List every product category available in the Vercel swag store, along with the number of products in each. Use this when the user asks what categories exist, what kinds of products are sold, or wants to browse the store at a high level.`,
  inputSchema: z.object({}),
  execute: async () => {
    "use step";
    try {
      const categories = await getCategories();
      return {
        count: categories.length,
        categories: categories.map((c) => ({
          slug: c.slug,
          name: c.name,
          productCount: c.productCount,
        })),
      };
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : "Unknown error";
      return { count: 0, categories: [], error: message };
    }
  },
});

export const returnOrder = tool({
  description: `File a return for one of the user's past orders. The user must provide an order ID and a reason. Example order IDs: 11111, 22222, 33333.`,
  inputSchema: z.object({
    orderId: z
      .string()
      .describe("The order ID the user wants to return."),
    reason: z
      .string()
      .min(10)
      .max(500)
      .describe("Why the user is returning the order."),
  }),
  execute: async ({ orderId, reason }) => {
    "use step";
    try {
      const order = await getOrder(orderId);
      if (order.status !== "fulfilled") {
        return {
          error: `Only fulfilled orders can be returned. Order ${orderId} is ${order.status}.`,
        };
      }
    } catch (err) {
      const message =
        err instanceof ApiRequestError ? err.message : "Unknown error";
      return { error: message };
    }

    const run = await start(returnFlow, [orderId, reason]);
    return {
      runId: run.runId,
      message: `Return request received for order ${orderId}.`,
    };
  },
});
