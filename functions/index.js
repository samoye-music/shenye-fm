import { handleIndexGet } from "./_lib/render.js";

export async function onRequestGet(context) {
  return handleIndexGet(context);
}
