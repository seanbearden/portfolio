import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { blogPosts, formatDate } from "@/lib/content";
import { pageCard, pngResponse } from "@/lib/social-card";

export const getStaticPaths = (async () =>
  (await blogPosts()).map((post) => ({ params: { slug: post.data.slug }, props: { post } }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props }) =>
  pngResponse(await pageCard({ label: `Writing · ${formatDate(props.post.data.date)}`, title: props.post.data.title }));
