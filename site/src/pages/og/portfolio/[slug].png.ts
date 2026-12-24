import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { projects } from "@/lib/content";
import { pageCard, pngResponse } from "@/lib/social-card";

export const getStaticPaths = (async () =>
  (await projects()).map((project) => ({ params: { slug: project.data.slug }, props: { project } }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props }) =>
  pngResponse(await pageCard({ label: "Work", title: props.project.data.title, subtitle: props.project.data.subtitle }));
