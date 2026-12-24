#!/bin/bash

# Step 1: Get filename
read -p "Enter a filename (without extension): " filename

# Step 2: Choose file format
read -p "Choose a file format ('md' or 'mdx'): " extension
while [[ "$extension" != "md" && "$extension" != "mdx" ]]; do
  echo "Invalid format; try again."
  read -p "Choose a file format ('md' or 'mdx'): " extension
done

# Step 3: Choose file creation location
# ⚠️ Default destination is the content repository, not src/content/article — the latter is ignored by .gitignore;
# it's a build-time cache copied from the content repo; writing there gets overwritten on next build and cannot be committed.
echo "Note: the source content lives in the zcblog-articles repository; this directory is only a gitignored build cache."
read -p "Enter the file destination (default: '../zcblog-articles'): " filepath
if [ -z "$filepath" ]; then
  filepath="../zcblog-articles"
fi

# Create directory (if it doesn't exist)
mkdir -p "$filepath"

# Full file path
fullpath="$filepath/$filename.$extension"

# Step 4: Whether to write default formatter
read -p "Write the default formatter? ('Yes' or 'No'): " write_formatter
write_formatter=$(echo "$write_formatter" | tr '[:upper:]' '[:lower:]')
while [[ "$write_formatter" != "yes" && "$write_formatter" != "no" && "$write_formatter" != "y" && "$write_formatter" != "n" ]]; do
  echo "Invalid input; try again."
  read -p "Write the default formatter? ('Yes' or 'No'): " write_formatter
  write_formatter=$(echo "$write_formatter" | tr '[:upper:]' '[:lower:]')
done

# Step 5: Write default formatter per selection
if [[ "$write_formatter" == "yes" || "$write_formatter" == "y" ]]; then
  cat <<EOL > "$fullpath"
---
title: $filename
description: $filename
pubDate: $(date +%F)
tags: ['']
image:
  url: 
  alt: 
sticky: 0
waline: false
---
EOL
else
  touch "$fullpath"
fi

echo "Created file: $fullpath"
