# DaVinci Resolve

Use the host connector only for an explicit Resolve task. Without it, finish locally and hand over the files with timing notes. Never install a bridge for a cut.

Check `get_resolve_status` and the installed scripting API. Launch only if the job requires it. Start with this read-only `run_script` check.

```python
pool = project.GetMediaPool() if project else None
folder = pool.GetCurrentFolder() if pool else None
timeline = project.GetCurrentTimeline() if project else None
result = [(item.GetName(), item.GetUniqueId()) if item else None for item in (project, folder, timeline)]
```

- Match project and bin to the request. A missing timeline is fine for a bin import. Stop before any ambiguous write. Recheck IDs inside the writing call.
- For an authorized import, compare absolute paths with `GetClipProperty("File Path")` in `folder.GetClipList()`. Import only missing files with `pool.ImportMedia([{"FilePath": path}])`. Read back the paths. Reconcile partial results before repeating. Leave the timeline alone unless asked to edit it.
- For grading or Fairlight repair, work on a copy. Preserve source start and length and verify sync on return. A rendered MP4 imports as one clip. State what actually reached Resolve.
