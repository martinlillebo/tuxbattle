declare module "*.png" {
  /** The image's URL in the browser build, or its file path when run by Bun. */
  const url: string;
  export default url;
}
