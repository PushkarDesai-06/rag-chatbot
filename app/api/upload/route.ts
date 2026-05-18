import { v4 as uuidv4 } from "uuid";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { parse } from "csv-parse/sync";
import {
  getEmbeddings,
  getQdrantClient,
  getVectorStore,
  COLLECTION,
  VECTOR_SIZE,
} from "@/lib/rag/setup";

const ALLOWED = new Set(["pdf", "txt", "csv"]);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file)
      return Response.json({ error: "No file provided." }, { status: 400 });

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED.has(ext)) {
      return Response.json(
        { error: "Unsupported file type. Use PDF, TXT, or CSV." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let rawDocs: Document[] = [];

    if (ext === "pdf") {
      const { PDFLoader } =
        await import("@langchain/community/document_loaders/fs/pdf");
      const loader = new PDFLoader(
        new Blob([buffer], { type: "application/pdf" }),
      );
      rawDocs = await loader.load();
    } else if (ext === "txt") {
      rawDocs = [
        new Document({
          pageContent: buffer.toString("utf-8"),
          metadata: { source: file.name },
        }),
      ];
    } else {
      // CSV: flatten each row into "key: value" pairs — compatible with csv-parse already installed
      const records = parse(buffer.toString("utf-8"), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Record<string, string>[];
      const text = records
        .map((row) =>
          Object.entries(row)
            .map(([k, v]) => `${k}: ${v}`)
            .join(", "),
        )
        .join("\n");
      rawDocs = [
        new Document({ pageContent: text, metadata: { source: file.name } }),
      ];
    }

    if (!rawDocs.some((d) => d.pageContent.trim())) {
      return Response.json(
        { error: "No text could be extracted from the file." },
        { status: 400 },
      );
    }

    // LangChain recursive splitter: prefers sentence/paragraph breaks over hard cuts
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 50,
    });
    const chunks = await splitter.splitDocuments(rawDocs);

    const documentId = uuidv4();
    const docsWithMeta = chunks
      .filter((chunk) => chunk.pageContent.trim().length > 0)
      .map(
        (chunk, i) =>
          new Document({
            pageContent: chunk.pageContent,
            metadata: {
              ...chunk.metadata,
              documentId,
              filename: file.name,
              chunkIndex: i,
            },
          }),
      );

    const embeddings = getEmbeddings();
    const client = getQdrantClient();

    // Ensure the collection exists before adding documents
    const { collections } = await client.getCollections();
    if (!collections.some((c) => c.name === COLLECTION)) {
      await client.createCollection(COLLECTION, {
        vectors: { size: VECTOR_SIZE, distance: "Cosine" },
      });
    }

    // Ensure payload index on the nested metadata field LangChain uses
    await client.createPayloadIndex(COLLECTION, {
      field_name: "metadata.documentId",
      field_schema: "keyword",
      wait: true,
    });

    const vectorStore = getVectorStore(embeddings, client);
    await vectorStore.addDocuments(docsWithMeta);

    return Response.json({
      documentId,
      filename: file.name,
      chunkCount: docsWithMeta.length,
    });
  } catch (err) {
    console.error("[upload]", err);
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : "An unexpected error occurred.",
      },
      { status: 500 },
    );
  }
}
