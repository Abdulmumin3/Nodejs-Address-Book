import { createServer } from "http";
import data from "./data.js";
import { getList } from "./list.js";
import { deleteAddress } from "./delete.js";
import { getForm } from "./form.js";
import { saveAddress } from "./save.js";
import { readFile, rename } from "fs";
import formidable from "formidable";

createServer((request, response) => {
    const parts = request.url.split("/");

    // DELETE
    if (parts.includes("delete")) {
        data.addresses = deleteAddress(data.addresses, parts[2]);
        redirect(response, "/");

        // NEW
    } else if (parts.includes("new")) {
        send(response, getForm());

        // EDIT
    } else if (parts.includes("edit")) {
        send(response, getForm(data.addresses, parts[2]));

        // SAVE (POST)
    } else if (parts.includes("save") && request.method === "POST") {
        const form = formidable({
            multiples: false,
            uploadDir: "./public/assets",
            keepExtensions: true,
        });

        form.parse(request, (err, fields, files) => {
            if (err) {
                response.statusCode = 500;
                response.end("Error parsing form");
                return;
            }

            const saveAndRedirect = () => {
                if (fields.id) fields.id = parseInt(fields.id, 10);
                if (!fields.file) {
                    fields.file = "/assets/default-profile.jpg";
                }

                data.addresses = saveAddress(data.addresses, fields);
                redirect(response, "/");
            };

            // Check if a file was uploaded
            if (files.upload) {
                // Modern Formidable gives `filepath`
                const uploadedFile = Array.isArray(files.upload) ? files.upload[0] : files.upload;

                if (uploadedFile && uploadedFile.size > 0 && uploadedFile.filepath) {
                    const oldPath = uploadedFile.filepath;
                    const newPath = `public/assets/${uploadedFile.originalFilename}`;

                    rename(oldPath, newPath, (err) => {
                        if (!err) {
                            fields.file = `/assets/${uploadedFile.originalFilename}`;
                        }
                        saveAndRedirect(); // save after file
                    });
                } else {
                    saveAndRedirect(); // no file uploaded
                }
            } else {
                saveAndRedirect(); // no file uploaded
            }
        });

        // SERVE ASSETS (images)
    } else if (request.url.startsWith("/assets") || request.url.endsWith(".css")) {
        const filePath = `public${request.url.replaceAll("%20", " ")}`;

        readFile(filePath, (err, dataFile) => {
            if (err) {
                response.statusCode = 404;
                response.end("File not found");
            } else {
                // set correct content type
                if (request.url.endsWith(".css")) {
                    response.setHeader("Content-Type", "text/css");
                }
                response.end(dataFile);
            }
        });

        // DEFAULT: SHOW LIST
    } else {
        send(response, getList(data.addresses));
    }
}).listen(8080, () => {
    console.log("Address book reachable at http://localhost:8080");
});

// Helper functions
function send(response, responseBody) {
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end(responseBody);
}

function redirect(response, to) {
    response.writeHead(302, { Location: to, "Content-Type": "text/plain" });
    response.end(`Redirecting to ${to}`);
}

// Save address and redirect
function saveAndRedirect(fields, response) {
    // parse id as number if it exists
    if (fields.id) fields.id = parseInt(fields.id, 10);
    if (!fields.file) {
        fields.file = "/assets/default-profile.jpg";
    }
    data.addresses = saveAddress(data.addresses, fields);
    redirect(response, "/");
}
