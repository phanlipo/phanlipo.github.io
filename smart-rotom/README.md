# Smart Rotom

The camera and file picker feed an in-memory canvas. A dedicated worker runs the INT8 ViT locally with ONNX Runtime Web (WASM). The first scan asks before downloading the model. Hugging Face is the sole source. Downloads and cache reads check the SHA-256 digest before inference. The browser caches the model in smart-rotom-models and the service worker caches the runtime after use. The current photo stays in session storage for reloads. Scan history contains results only. Photos are never transmitted.

## Sources

- [Classifier](https://huggingface.co/imjeffhi/pokemon_classifier) and [ONNX conversion](https://huggingface.co/phanlipo/pokemon-classifier-onnx). The ONNX model card declares MIT. The repository does not bundle weights.
- [PokéAPI CSV data](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) from pokemon_species_names, pokemon, pokemon_types and type_names. dex.json stores German and English name, genus and types followed by height in decimeters and weight in hectograms. Row index plus one equals the national number for classes 1–898.

## Verification

Run the smart-rotom Playwright suite with ROTOM_MODEL pointing to model_quantized.onnx and ROTOM_IMAGE pointing to a Pikachu image to include inference. The other tests require no model.

## Optional comparison

By default, only the comparison button loads the selected profile or all three scan candidates from [PokéAPI official artwork](https://github.com/PokeAPI/sprites/tree/master/sprites/pokemon/other/official-artwork). A device-local setting can enable automatic loading on scans, restored scans and profile selections. GitHub receives the requested national numbers and the network address. No photo, score, search text, credentials or referrer is sent. The scanner, search and text profiles remain available without this request. A new scan releases the temporary image URLs.
