#!/bin/bash

# ===========================================
# Multi-Platform Docker Build Script
# Supports: linux/amd64 (x86_64) & linux/arm64
# ===========================================

set -e

# Configuration
IMAGE_PREFIX="${DOCKER_REGISTRY:-}"  # Optional: your docker registry
BACKEND_IMAGE="youtube-optimizer-backend"
FRONTEND_IMAGE="youtube-optimizer-frontend"
VERSION="${VERSION:-latest}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Multi-Platform Docker Build Script${NC}"
echo -e "${GREEN}========================================${NC}"

# Check if buildx is available
if ! docker buildx version &> /dev/null; then
    echo -e "${RED}Error: Docker Buildx is required for multi-platform builds${NC}"
    echo "Please install Docker Desktop or enable buildx"
    exit 1
fi

# Create/use multi-platform builder
BUILDER_NAME="multiarch-builder"
if ! docker buildx inspect $BUILDER_NAME &> /dev/null; then
    echo -e "${YELLOW}Creating multi-platform builder...${NC}"
    docker buildx create --name $BUILDER_NAME --use --bootstrap
else
    docker buildx use $BUILDER_NAME
fi

# Parse arguments
PUSH_FLAG=""
PLATFORMS="linux/amd64,linux/arm64"

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --push) PUSH_FLAG="--push"; shift ;;
        --platform) PLATFORMS="$2"; shift 2 ;;
        --version) VERSION="$2"; shift 2 ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
done

echo -e "${YELLOW}Building for platforms: ${PLATFORMS}${NC}"
echo -e "${YELLOW}Version: ${VERSION}${NC}"

# Build Backend
echo -e "\n${GREEN}[1/2] Building Backend Image...${NC}"
docker buildx build \
    --platform $PLATFORMS \
    -f Dockerfile.backend \
    -t ${IMAGE_PREFIX}${BACKEND_IMAGE}:${VERSION} \
    -t ${IMAGE_PREFIX}${BACKEND_IMAGE}:latest \
    $PUSH_FLAG \
    --load-if-single-platform \
    .

# Build Frontend
echo -e "\n${GREEN}[2/2] Building Frontend Image...${NC}"
docker buildx build \
    --platform $PLATFORMS \
    -f Dockerfile.frontend \
    -t ${IMAGE_PREFIX}${FRONTEND_IMAGE}:${VERSION} \
    -t ${IMAGE_PREFIX}${FRONTEND_IMAGE}:latest \
    $PUSH_FLAG \
    --load-if-single-platform \
    .

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}  Build Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Images built:"
echo "  - ${BACKEND_IMAGE}:${VERSION}"
echo "  - ${FRONTEND_IMAGE}:${VERSION}"
echo ""
echo "To push to registry, run:"
echo "  ./build-multiarch.sh --push"
echo ""
echo "To build for specific platform only:"
echo "  ./build-multiarch.sh --platform linux/amd64"
echo "  ./build-multiarch.sh --platform linux/arm64"
