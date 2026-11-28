export interface CompileSuccessResponse {
  ok: true;
  pdf: string; // base64-encoded PDF bytes
  log: string;
  mainFile: string;
}

export interface CompileFailureResponse {
  ok: false;
  log: string;
  errors: string[];
  candidates?: string[];
}

export type CompileResponse = CompileSuccessResponse | CompileFailureResponse;

export interface UploadedFileEntry {
  relativePath: string;
  data: Buffer;
}
