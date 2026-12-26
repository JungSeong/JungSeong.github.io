#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p build
for pass in 1 2; do
    pdflatex -no-shell-escape -halt-on-error -interaction=nonstopmode -file-line-error -output-directory=build resume.tex
done
mv -f build/resume.pdf ../seongwon-resume.pdf
echo "Built ../seongwon-resume.pdf"
