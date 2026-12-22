import { handlePostGet } from "../_lib/render.js";

export async function onRequestGet(context) {
  return handlePostGet(context);
}
