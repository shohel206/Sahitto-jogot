```react
// ... existing code ...
      setTitle("");
      setAuthorName("");
      setContent("");
      setCoverFile(null);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "প্রকাশ করতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setLoading(false);
    }
  }
// ... existing code ...
```
