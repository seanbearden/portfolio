import { defaultCard, pngResponse } from "@/lib/social-card";

export const GET = async () => pngResponse(await defaultCard());
