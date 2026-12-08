# Sample images

These three photos power the "Try a sample waste image" row on the dashboard. They are drawn from the
[RealWaste](https://huggingface.co/datasets/shzaibvohra/realwaste) dataset (CC-BY-4.0) and are included so the
project can be demonstrated without hunting for a test photo.

| File | RealWaste source class | EcoSort category |
|---|---|---|
| `pet_bottle.jpg` | Plastic | Recyclable |
| `food_scraps.jpg` | Food Organics | Biodegradable |
| `foil_wrapper.jpg` | Miscellaneous Trash | Non-Recyclable |

`GET /api/samples` only lists a sample when the corresponding file exists, so deleting one simply removes it from
the UI. The server mounts this folder at `/samples`.

If you redistribute these images, keep the RealWaste attribution from the root README:

> Mahdi A. RealWaste: A Novel Real-Life Data Set for Landfill Waste Classification Using Deep Learning.
> *Information* 2023. CC-BY-4.0.
